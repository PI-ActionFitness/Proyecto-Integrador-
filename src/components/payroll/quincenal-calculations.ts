import { calculateTransportAllowance } from "@/lib/calculations";

export type QuincenaPeriod = "QUINCENA_1" | "QUINCENA_2";
export type PeriodStatus = "EN_CURSO" | "CERRADA" | "PAGADA";

export interface QuincenaEmployee {
  id: string;
  name: string;
  documentNumber: string;
  role: "COACH" | "COACH_PRO" | "ASEADOR" | "ASESOR";
  baseSalary: number;
}

export interface QuincenaWorkLog {
  id: string;
  employeeId: string;
  date: string;
  shiftType: string;
  startTime1: string;
  endTime1: string;
  startTime2?: string | null;
  endTime2?: string | null;
  authorizedBy: string;
  hoursWorked: number;
  isHoliday: boolean;
  isClosed?: boolean;
  totalPayment: number;
}

export interface PeriodClosedInfo {
  closedAt: string | null;
  closedByEmail: string | null;
  periodCode: string;
  reopenedAt?: string | null;
  reopenedByEmail?: string | null;
  paidAt?: string | null;
  paidByEmail?: string | null;
}

export const MONTHS = [
  { value: 1, label: "Enero" },
  { value: 2, label: "Febrero" },
  { value: 3, label: "Marzo" },
  { value: 4, label: "Abril" },
  { value: 5, label: "Mayo" },
  { value: 6, label: "Junio" },
  { value: 7, label: "Julio" },
  { value: 8, label: "Agosto" },
  { value: 9, label: "Septiembre" },
  { value: 10, label: "Octubre" },
  { value: 11, label: "Noviembre" },
  { value: 12, label: "Diciembre" },
];

export const YEARS = [2025, 2026, 2027];

export function getQuincenaLabel(
  period: QuincenaPeriod,
  month: number,
  year: number,
): string {
  const monthLabel = MONTHS.find((m) => m.value === month)?.label || "Mes";
  return period === "QUINCENA_1"
    ? `Quincena 1 (01 al 15 de ${monthLabel} ${year})`
    : `Quincena 2 (16 al 30/31 de ${monthLabel} ${year})`;
}

// Filtra por mes, año y quincena usando la fecha UTC del turno.
export function filterLogsByQuincena<T extends { date: string }>(
  logs: T[],
  period: QuincenaPeriod,
  month: number,
  year: number,
): T[] {
  const isQ1 = period === "QUINCENA_1";
  return logs.filter((log) => {
    const d = new Date(log.date);
    const logYear = d.getUTCFullYear();
    const logMonth = d.getUTCMonth() + 1;
    const logDay = d.getUTCDate();

    if (logYear !== year || logMonth !== month) return false;
    if (isQ1) {
      return logDay >= 1 && logDay <= 15;
    } else {
      return logDay >= 16 && logDay <= 31;
    }
  });
}

export interface PayrollRow {
  emp: QuincenaEmployee;
  empLogs: QuincenaWorkLog[];
  basicQuincenal: number;
  turnosCount: number;
  horasTurnos: number;
  pagoTurnos: number;
  daysForTransport: number;
  transportCalc: ReturnType<typeof calculateTransportAllowance>;
  auxTransporte: number;
  totalDevengado: number;
  deduccionSalud: number;
  deduccionPension: number;
  totalDeducciones: number;
  netoPagar: number;
}

// Liquidación quincenal de la tabla. Difiere de la del desprendible (C3): no unificar aquí.
export function computePayrollRows(
  employees: QuincenaEmployee[],
  workLogs: QuincenaWorkLog[],
  year?: number,
): PayrollRow[] {
  return employees.map((emp) => {
    const empLogs = workLogs.filter((l) => l.employeeId === emp.id);

    const basicQuincenal = Math.round(emp.baseSalary / 2);
    const turnosCount = empLogs.length;
    const horasTurnos =
      Math.round(empLogs.reduce((acc, l) => acc + l.hoursWorked, 0) * 100) /
      100;
    const pagoTurnos = Math.round(
      empLogs.reduce((acc, l) => acc + l.totalPayment, 0),
    );

    // Regla contable de nómina: Auxilio de transporte completo por período de 15 días
    // (independientemente de descansos de ley) salvo faltas injustificadas
    const daysForTransport = 15;
    const transportCalc = calculateTransportAllowance(
      emp.baseSalary,
      daysForTransport,
      year,
    );
    const auxTransporte = transportCalc.proportionalAllowance;

    const totalDevengado = basicQuincenal + pagoTurnos + auxTransporte;

    // Base IBC sin auxilio de transporte
    const ibcBase = Math.max(0, totalDevengado - auxTransporte);
    const deduccionSalud = Math.round(ibcBase * 0.04);
    const deduccionPension = Math.round(ibcBase * 0.04);
    const totalDeducciones = deduccionSalud + deduccionPension;
    const netoPagar = totalDevengado - totalDeducciones;

    return {
      emp,
      empLogs,
      basicQuincenal,
      turnosCount,
      horasTurnos,
      pagoTurnos,
      daysForTransport,
      transportCalc,
      auxTransporte,
      totalDevengado,
      deduccionSalud,
      deduccionPension,
      totalDeducciones,
      netoPagar,
    };
  });
}

export interface PayrollTotals {
  totalNeto: number;
  totalDevengado: number;
  totalDeducciones: number;
  totalTurnosPago: number;
  totalHoras: number;
  totalSalud: number;
  totalPension: number;
  totalTransporte: number;
}

export function computePayrollTotals(payrollRows: PayrollRow[]): PayrollTotals {
  return payrollRows.reduce(
    (acc, r) => ({
      totalNeto: acc.totalNeto + r.netoPagar,
      totalDevengado: acc.totalDevengado + r.totalDevengado,
      totalDeducciones: acc.totalDeducciones + r.totalDeducciones,
      totalTurnosPago: acc.totalTurnosPago + r.pagoTurnos,
      totalHoras: acc.totalHoras + r.horasTurnos,
      totalSalud: acc.totalSalud + r.deduccionSalud,
      totalPension: acc.totalPension + r.deduccionPension,
      totalTransporte: acc.totalTransporte + r.auxTransporte,
    }),
    {
      totalNeto: 0,
      totalDevengado: 0,
      totalDeducciones: 0,
      totalTurnosPago: 0,
      totalHoras: 0,
      totalSalud: 0,
      totalPension: 0,
      totalTransporte: 0,
    },
  );
}
