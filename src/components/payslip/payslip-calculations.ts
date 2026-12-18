import type { PaySlipData } from "@/lib/payslip-pdf";
import { DEFAULT_LEGAL_YEAR, getLegalParameters } from "@/lib/legal-parameters";
import {
  defaultBasic,
  defaultTransportDays,
  MOBILITY_ALLOWANCE,
  settlePeriod,
  type PayrollPeriodKind,
  type PeriodSupplements,
} from "@/lib/payroll";

// Desprendible: entradas editables sobre la liquidación única de src/lib/payroll (E2.2).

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
  isExtraDay?: boolean;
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

// Parámetros legales del periodo que muestra el desprendible.
export interface PaySlipLegal {
  holidayMultiplier: number;
  dailyTransportAllowance: number;
  transportAllowance: number;
  transportThreshold: number;
}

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

export function toPeriodKind(periodType: PaySlipPeriod): PayrollPeriodKind {
  return periodType === "MES_COMPLETO" ? "MES" : "QUINCENA";
}

export function getDefaultBasic(baseSalary: number, periodType: PaySlipPeriod): number {
  return defaultBasic(baseSalary, toPeriodKind(periodType));
}

export function getDefaultTransportDays(periodType: PaySlipPeriod): string {
  return String(defaultTransportDays(toPeriodKind(periodType)));
}

// Auxilio de movilidad (no salarial), mismo valor que usa la tabla quincenal.
export function getDefaultMobility(periodType: PaySlipPeriod): string {
  return String(MOBILITY_ALLOWANCE[toPeriodKind(periodType)]);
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

export interface TransportResult {
  isEntitledToTransport: boolean;
  transportDays: number;
  transportAllowance: number;
}

// Auxilio de transporte prorrateado por días efectivos; solo hasta 2 SMMLV.
export function computeTransport(
  baseSalary: number,
  transportDaysInput: string,
  year?: number,
): TransportResult {
  const legal = getLegalParameters(year);
  const isEntitledToTransport = baseSalary <= legal.transportThreshold;
  const transportDays = Math.max(0, parseInt(transportDaysInput, 10) || 0);
  const transportAllowance = isEntitledToTransport
    ? Math.round(transportDays * legal.dailyTransportAllowance)
    : 0;
  return { isEntitledToTransport, transportDays, transportAllowance };
}

export interface SettlementInputs {
  baseSalary: number;
  periodType: PaySlipPeriod;
  // Año del periodo: define el SMMLV del IBC mínimo y el auxilio de transporte.
  year?: number;
  basicSalaryInput: string;
  nightHoursInput: string;
  // Valor del recargo nocturno (calculado desde las horas o ajustado a mano).
  supplementaryPayInput: string;
  holidayPayInput: string;
  holidayHoursInput: string;
  overtimePayInput: string;
  extraDayPayInput: string;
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
  overtimePayNum: number;
  extraDayPayNum: number;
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

const hoursOf = (input: string) =>
  Math.round((parseFloat(String(input).replace(/,/g, ".")) || 0) * 100) / 100;

// Convierte las entradas del formulario en ajustes explícitos de la liquidación única.
export function computeSettlement(input: SettlementInputs): Settlement {
  const money = (v: string) => Math.round(parseMoneyInput(v));
  const r = settlePeriod({
    baseSalary: input.baseSalary,
    year: input.year ?? DEFAULT_LEGAL_YEAR,
    periodKind: toPeriodKind(input.periodType),
    shifts: [],
    overrides: {
      basic: money(input.basicSalaryInput),
      nightSurcharge: money(input.supplementaryPayInput),
      holidaySurcharge: money(input.holidayPayInput),
      overtimePay: money(input.overtimePayInput),
      extraDayPay: money(input.extraDayPayInput),
      transportDays: input.transportDays,
      mobility: money(input.mobilityAllowanceInput),
      monta: money(input.auxilioMonta),
      completarTurno: money(input.completarTurnoValue),
      disability: money(input.disabilityPay),
      otherDeductions: money(input.otherDeductions),
    },
  });
  return {
    basicNum: r.basic,
    nightHoursNum: hoursOf(input.nightHoursInput),
    nightSurchargeNum: r.nightSurcharge,
    holidayPayNum: r.holidaySurcharge,
    holidayHoursNum: hoursOf(input.holidayHoursInput),
    overtimePayNum: r.overtimePay,
    extraDayPayNum: r.extraDayPay,
    transportNum: r.transport,
    mobilityNum: r.mobility,
    auxilioMontaNum: r.monta,
    completarTurnoNum: r.completarTurno,
    disabilityNum: r.disability,
    otherDeductionsNum: r.otherDeductions,
    totalEarnings: r.totalEarnings,
    ibcBase: r.ibc,
    healthContribution: r.health,
    pensionContribution: r.pension,
    totalDeductions: r.totalDeductions,
    netPay: r.netPay,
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
  supplements: PeriodSupplements;
  transportDays: number;
  completarTurnoHours: string;
  holidayMultiplier?: number;
}

export function buildPaySlipPayload({
  employee,
  filteredLogs,
  periodType,
  hourlyRate,
  texts,
  settlement,
  supplements,
  transportDays,
  completarTurnoHours,
  holidayMultiplier,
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
      holidayPay: settlement.holidayPayNum,
      holidayHours: settlement.holidayHoursNum,
      overtimePay: settlement.overtimePayNum,
      overtimeHours: supplements.overtimeHours,
      extraDayPay: settlement.extraDayPayNum,
      extraDayHours: supplements.extraDayHours,
      transportAllowance: settlement.transportNum,
      transportDays: transportDays,
      mobilityAllowance: settlement.mobilityNum,
      auxilioMonta: settlement.auxilioMontaNum,
      completarTurno: settlement.completarTurnoNum,
      completarTurnoHours: completarTurnoHours || "15.00",
      holidayMultiplier,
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
