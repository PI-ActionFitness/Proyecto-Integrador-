import type { PaySlipData } from "@/lib/payslip-pdf";
import {
  calculateHourlyRate,
  calculateNightSurcharge,
  calculateShiftWithTimes,
  splitDayAndNightMinutes,
} from "@/lib/calculations";
import { LIMITE_AUXILIO_TRANSPORTE, SMMLV_2026 } from "@/lib/constants";

// Liquidación del desprendible. Difiere de la tabla quincenal (C3): no unificar en un refactor.

export type PaySlipPeriod = "QUINCENA_1" | "QUINCENA_2" | "MES_COMPLETO";

export interface PaySlipLocation {
  name: string;
  costCenterCode: string;
}

export interface PaySlipEmployee {
  id: string;
  name: string;
  documentNumber: string;
  role: string;
  baseSalary: number;
  location?: PaySlipLocation | null;
}

export interface PaySlipWorkLog {
  id: string;
  date: string | Date;
  shiftType: string;
  startTime1?: string;
  endTime1?: string;
  startTime2?: string | null;
  endTime2?: string | null;
  hoursWorked: number;
  totalPayment: number;
  isHoliday: boolean;
  location?: PaySlipLocation | null;
}

export const MONTH_NAMES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

// Tarifa diaria: $249.095 mensual / 30 días base CST.
export const VALOR_DIA_TRANSPORTE = 8303.17;

export function parseMoneyInput(val: string | number): number {
  if (typeof val === "number") return isNaN(val) ? 0 : val;
  const cleanStr = String(val).trim().replace(/\$/g, "").replace(/\s/g, "");
  if (!cleanStr) return 0;
  const normalized = /^\d{1,3}(\.\d{3})+$/.test(cleanStr)
    ? cleanStr.replace(/\./g, "")
    : cleanStr.replace(/,/g, ".");
  const num = parseFloat(normalized);
  return isNaN(num) ? 0 : num;
}

export function getDefaultBasic(
  baseSalary: number,
  periodType: PaySlipPeriod,
): number {
  return periodType === "MES_COMPLETO"
    ? baseSalary
    : Math.round(baseSalary / 2);
}

export function getDefaultTransportDays(periodType: PaySlipPeriod): string {
  return periodType === "MES_COMPLETO" ? "30" : "15";
}

// Auxilio de movilidad (no salarial): $119.278 por quincena o $238.556 por mes.
export function getDefaultMobility(periodType: PaySlipPeriod): string {
  return periodType === "MES_COMPLETO" ? "238556" : "119278";
}

export function filterLogsByPeriod<T extends { date: string | Date }>(
  workLogs: T[],
  periodType: PaySlipPeriod,
): T[] {
  return workLogs.filter((log) => {
    const logDate = new Date(log.date);
    const day = logDate.getUTCDate();

    if (periodType === "QUINCENA_1") {
      return day >= 1 && day <= 15;
    } else if (periodType === "QUINCENA_2") {
      return day >= 16 && day <= 31;
    }
    return true; // MES_COMPLETO
  });
}

// Un turno se liquida como dominical o festivo oficial cuando viene marcado así.
function isDominicalOrHoliday(log: PaySlipWorkLog): boolean {
  return Boolean(log.isHoliday);
}

export interface HolidayMetrics {
  holidayMin: number;
  holidayHours: number;
  holidayPay: number;
}

// Dominicales y festivos con tarifa legal 1.90x.
export function computeHolidayMetrics(
  filteredLogs: PaySlipWorkLog[],
  baseSalary: number,
): HolidayMetrics {
  let holidayMin = 0;
  let holidayPay = 0;

  filteredLogs.forEach((log) => {
    if (
      isDominicalOrHoliday(log) &&
      log.startTime1 &&
      log.endTime1 &&
      log.shiftType !== "DESCANSO"
    ) {
      const calc = calculateShiftWithTimes(
        baseSalary,
        log.startTime1,
        log.endTime1,
        log.startTime2,
        log.endTime2,
        true, // Forzar recargo dominical/festivo 1.90x
      );
      holidayMin += calc.totalMinutes;
      holidayPay += calc.totalPayment;
    }
  });

  const holidayHours = Math.round((holidayMin / 60) * 100) / 100;
  return {
    holidayMin,
    holidayHours,
    holidayPay: Math.round(holidayPay),
  };
}

export interface ShiftMetrics {
  totalDayMin: number;
  totalNightMin: number;
  dayHours: number;
  nightHours: number;
  otHours: number;
  formattedDayDuration: string;
  formattedNightDuration: string;
  nightSurcharge: number;
  otPay: number;
  totalSupplementary: number;
}

// Horas diurnas, nocturnas y extras de días ordinarios (los festivos se liquidan aparte).
export function computeShiftMetrics(
  filteredLogs: PaySlipWorkLog[],
  baseSalary: number,
): ShiftMetrics {
  let totalDayMin = 0;
  let totalNightMin = 0;
  let totalOtMin = 0;

  filteredLogs.forEach((log) => {
    if (
      !isDominicalOrHoliday(log) &&
      log.startTime1 &&
      log.endTime1 &&
      log.shiftType !== "DESCANSO"
    ) {
      const b1 = splitDayAndNightMinutes(log.startTime1, log.endTime1);
      const b2 =
        log.startTime2 && log.endTime2
          ? splitDayAndNightMinutes(log.startTime2, log.endTime2)
          : { dayMinutes: 0, nightMinutes: 0, totalMinutes: 0 };

      const dayMin = b1.dayMinutes + b2.dayMinutes;
      const nightMin = b1.nightMinutes + b2.nightMinutes;
      const totMin = dayMin + nightMin;

      totalDayMin += dayMin;
      totalNightMin += nightMin;
      if (totMin > 480) {
        totalOtMin += totMin - 480;
      }
    }
  });

  const dayHours = Math.round((totalDayMin / 60) * 100) / 100;
  const nightHours = Math.round((totalNightMin / 60) * 100) / 100;
  const otHours = Math.round((totalOtMin / 60) * 100) / 100;

  // Recargo nocturno ordinario: 35% del valor hora (con 4 decimales según estándar contable)
  const exactHourlyRate = calculateHourlyRate(baseSalary);
  const nightSurcharge = Math.round(
    (totalNightMin / 60) * exactHourlyRate * 0.35,
  );
  const otPay = Math.round((totalOtMin / 60) * exactHourlyRate * 1.25);
  const totalSupplementary = nightSurcharge + otPay;

  const formattedDayDuration = `${Math.floor(totalDayMin / 60)}h ${totalDayMin % 60}m`;
  const formattedNightDuration = `${Math.floor(totalNightMin / 60)}h ${totalNightMin % 60}m`;

  return {
    totalDayMin,
    totalNightMin,
    dayHours,
    nightHours,
    otHours,
    formattedDayDuration,
    formattedNightDuration,
    nightSurcharge,
    otPay,
    totalSupplementary,
  };
}

// Con básico fijo, lo suplementario son recargos y extras; sin básico, la suma de turnos no festivos.
export function computeAutoSupplementaryPay(
  filteredLogs: PaySlipWorkLog[],
  baseSalary: number,
  shiftMetrics: ShiftMetrics,
): number {
  return baseSalary > 0
    ? shiftMetrics.totalSupplementary
    : filteredLogs
        .filter((l) => !isDominicalOrHoliday(l))
        .reduce((acc, l) => acc + l.totalPayment, 0);
}

export interface TransportResult {
  isEntitledToTransport: boolean;
  transportDays: number;
  transportAllowance: number;
}

// Auxilio de transporte prorrateado por días efectivos; solo hasta 2 SMMLV.
export function computeTransport(
  baseSalary: number,
  transportDaysInput: string,
): TransportResult {
  const isEntitledToTransport = baseSalary <= LIMITE_AUXILIO_TRANSPORTE;
  const transportDays = Math.max(0, parseInt(transportDaysInput, 10) || 0);
  const transportAllowance = isEntitledToTransport
    ? Math.round(transportDays * VALOR_DIA_TRANSPORTE)
    : 0;
  return { isEntitledToTransport, transportDays, transportAllowance };
}

export interface SettlementInputs {
  baseSalary: number;
  periodType: PaySlipPeriod;
  basicSalaryInput: string;
  nightHoursInput: string;
  supplementaryPayInput: string;
  isManualSurchargeOverride: boolean;
  holidayPayInput: string;
  holidayHoursInput: string;
  transportAllowance: number;
  transportDays: number;
  mobilityAllowanceInput: string;
  auxilioMonta: string;
  completarTurnoValue: string;
  disabilityPay: string;
  otherDeductions: string;
}

export interface Settlement {
  basicNum: number;
  nightHoursNum: number;
  nightSurchargeNum: number;
  holidayPayNum: number;
  holidayHoursNum: number;
  transportNum: number;
  mobilityNum: number;
  auxilioMontaNum: number;
  completarTurnoNum: number;
  disabilityNum: number;
  otherDeductionsNum: number;
  totalEarnings: number;
  ibcBase: number;
  healthContribution: number;
  pensionContribution: number;
  totalDeductions: number;
  netPay: number;
}

// Liquidación del periodo con valores redondeados a enteros para consistencia contable.
export function computeSettlement(input: SettlementInputs): Settlement {
  const { baseSalary, periodType } = input;
  const basicNum = Math.round(parseMoneyInput(input.basicSalaryInput));
  const nightHoursNum =
    Math.round(
      (parseFloat(String(input.nightHoursInput).replace(/,/g, ".")) || 0) * 100,
    ) / 100;

  // Cálculo exacto del recargo nocturno:
  // Cuando el usuario ingresa 26 horas, calculateNightSurcharge(baseSalary, 26) arroja estrictamente $75.873
  const nightSurchargeNum = input.isManualSurchargeOverride
    ? Math.round(parseMoneyInput(input.supplementaryPayInput))
    : baseSalary > 0
      ? calculateNightSurcharge(baseSalary, nightHoursNum)
      : Math.round(parseMoneyInput(input.supplementaryPayInput));

  const holidayPayNum = Math.round(parseMoneyInput(input.holidayPayInput));
  const holidayHoursNum =
    Math.round(
      (parseFloat(String(input.holidayHoursInput).replace(/,/g, ".")) || 0) *
        100,
    ) / 100;
  const transportNum = Math.round(input.transportAllowance || 0);
  const mobilityNum = Math.round(parseMoneyInput(input.mobilityAllowanceInput));
  const auxilioMontaNum = Math.round(parseMoneyInput(input.auxilioMonta));
  const completarTurnoNum = Math.round(
    parseMoneyInput(input.completarTurnoValue),
  );
  const disabilityNum = Math.round(parseMoneyInput(input.disabilityPay));
  const otherDeductionsNum = Math.round(parseMoneyInput(input.otherDeductions));

  // Total Devengado: Suma de todos los conceptos de ingresos
  const totalEarnings =
    basicNum +
    nightSurchargeNum +
    holidayPayNum +
    transportNum +
    mobilityNum +
    auxilioMontaNum +
    completarTurnoNum +
    disabilityNum;

  // IBC: Básico + Recargos + Dominicales/Festivos + Incapacidades. Transporte, movilidad,
  // monta y completar turno quedan excluidos. Nunca inferior al SMMLV proporcional (Ley 100 Art. 18).
  const calculatedIbc =
    basicNum + nightSurchargeNum + holidayPayNum + disabilityNum;
  const periodDays = periodType === "MES_COMPLETO" ? 30 : 15;
  const effectiveDaysForIbc = Math.min(input.transportDays, periodDays);
  const minLegalIbc =
    baseSalary >= SMMLV_2026 && effectiveDaysForIbc > 0
      ? Math.round((SMMLV_2026 / 30) * effectiveDaysForIbc)
      : 0;

  const ibcBase = Math.max(calculatedIbc, minLegalIbc);

  // Deducciones legales de ley: 4% EPS y 4% AFP sobre el IBC
  const healthContribution = Math.round(ibcBase * 0.04);
  const pensionContribution = Math.round(ibcBase * 0.04);
  const totalLegalDeductions = healthContribution + pensionContribution;

  const totalDeductions = totalLegalDeductions + otherDeductionsNum;

  // Neto a pagar exacto (Total Devengado - Total Deducciones)
  const netPay = Math.max(0, totalEarnings - totalDeductions);

  return {
    basicNum,
    nightHoursNum,
    nightSurchargeNum,
    holidayPayNum,
    holidayHoursNum,
    transportNum,
    mobilityNum,
    auxilioMontaNum,
    completarTurnoNum,
    disabilityNum,
    otherDeductionsNum,
    totalEarnings,
    ibcBase,
    healthContribution,
    pensionContribution,
    totalDeductions,
    netPay,
  };
}

export interface PeriodTexts {
  printDateStr: string;
  settlementDateStr: string;
  periodLabel: string;
}

// Textos formales del documento; la fecha de impresión se recibe para que el cálculo sea puro.
export function buildPeriodTexts(
  periodType: PaySlipPeriod,
  selectedMonth: number,
  selectedYear: number,
  today: Date,
): PeriodTexts {
  const monthName = MONTH_NAMES[selectedMonth - 1] || "Mes";
  const printDateStr = today.toLocaleDateString("es-CO", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

  const settlementDateStr =
    periodType === "QUINCENA_1"
      ? `15/${String(selectedMonth).padStart(2, "0")}/${selectedYear}`
      : `30/${String(selectedMonth).padStart(2, "0")}/${selectedYear}`;

  const periodLabel =
    periodType === "QUINCENA_1"
      ? `Quincena 1 (01 al 15 de ${monthName} ${selectedYear})`
      : periodType === "QUINCENA_2"
        ? `Quincena 2 (16 al 30 de ${monthName} ${selectedYear})`
        : `Mes Completo (01 al 30 de ${monthName} ${selectedYear})`;

  return { printDateStr, settlementDateStr, periodLabel };
}

export interface PaySlipPayloadInputs {
  employee: PaySlipEmployee;
  filteredLogs: PaySlipWorkLog[];
  periodType: PaySlipPeriod;
  hourlyRate: number;
  texts: PeriodTexts;
  settlement: Settlement;
  shiftMetrics: ShiftMetrics;
  transportDays: number;
  completarTurnoHours: string;
}

export function buildPaySlipPayload({
  employee,
  filteredLogs,
  periodType,
  hourlyRate,
  texts,
  settlement,
  shiftMetrics,
  transportDays,
  completarTurnoHours,
}: PaySlipPayloadInputs): PaySlipData {
  // Sede y Centro de Costos para el comprobante
  const shiftWithLoc = filteredLogs.find((l) => l.location);
  const loc = shiftWithLoc?.location ||
    employee.location || { name: "CC Viva", costCenterCode: "046" };

  return {
    location: loc,
    employee: {
      id: employee.id,
      name: employee.name,
      documentNumber: employee.documentNumber,
      role: employee.role,
      baseSalary: employee.baseSalary,
      hourlyRate,
    },
    period: {
      type: periodType,
      label: texts.periodLabel,
      startDateStr: periodType === "QUINCENA_2" ? "16" : "01",
      endDateStr: periodType === "QUINCENA_1" ? "15" : "30",
      settlementDate: texts.settlementDateStr,
      printDate: texts.printDateStr,
    },
    earnings: {
      basicSalary: settlement.basicNum,
      supplementaryPay: settlement.nightSurchargeNum,
      supplementaryHours: settlement.nightHoursNum,
      nightHours: settlement.nightHoursNum,
      nightHoursFormatted: `${settlement.nightHoursNum} hrs`,
      nightSurchargePay: settlement.nightSurchargeNum,
      dayHoursFormatted:
        shiftMetrics.totalDayMin > 0
          ? shiftMetrics.formattedDayDuration
          : undefined,
      holidayPay: settlement.holidayPayNum,
      holidayHours: settlement.holidayHoursNum,
      transportAllowance: settlement.transportNum,
      transportDays: transportDays,
      mobilityAllowance: settlement.mobilityNum,
      auxilioMonta: settlement.auxilioMontaNum,
      completarTurno: settlement.completarTurnoNum,
      completarTurnoHours: completarTurnoHours || "15.00",
      disabilityPay: settlement.disabilityNum,
      totalEarnings: settlement.totalEarnings,
    },
    deductions: {
      healthContribution: settlement.healthContribution,
      pensionContribution: settlement.pensionContribution,
      otherDeductions: settlement.otherDeductionsNum,
      totalDeductions: settlement.totalDeductions,
      ibcBase: settlement.ibcBase,
    },
    netPay: settlement.netPay,
  };
}
