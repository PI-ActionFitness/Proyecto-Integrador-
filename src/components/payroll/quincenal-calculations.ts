import { settlePeriod, type SettlementResult } from "@/lib/payroll";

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
  isExtraDay?: boolean;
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
  settlement: SettlementResult;
  basicQuincenal: number;
  turnosCount: number;
  horasTurnos: number;
  // Recargos, horas extra y días extra: lo que se paga encima del salario fijo.
  suplementario: number;
  daysForTransport: number;
  auxTransporte: number;
  movilidad: number;
  totalDevengado: number;
  deduccionSalud: number;
  deduccionPension: number;
  totalDeducciones: number;
  netoPagar: number;
}

// Liquidación quincenal con valores por defecto: la misma que el desprendible sin ajustes (E2.2).
export function computePayrollRows(
  employees: QuincenaEmployee[],
  workLogs: QuincenaWorkLog[],
  year: number,
): PayrollRow[] {
  return employees.map((emp) => {
    const empLogs = workLogs.filter((l) => l.employeeId === emp.id);
    const settlement = settlePeriod({
      baseSalary: emp.baseSalary,
      year,
      periodKind: "QUINCENA",
      shifts: empLogs,
    });
    const sup = settlement.supplements;
    return {
      emp,
      empLogs,
      settlement,
      basicQuincenal: settlement.basic,
      turnosCount: sup.shiftsCount,
      horasTurnos: sup.hoursWorked,
      suplementario: sup.supplementary,
      daysForTransport: settlement.transportDays,
      auxTransporte: settlement.transport,
      movilidad: settlement.mobility,
      totalDevengado: settlement.totalEarnings,
      deduccionSalud: settlement.health,
      deduccionPension: settlement.pension,
      totalDeducciones: settlement.totalDeductions,
      netoPagar: settlement.netPay,
    };
  });
}

export interface PayrollTotals {
  totalNeto: number;
  totalDevengado: number;
  totalDeducciones: number;
  totalSuplementario: number;
  totalHoras: number;
  totalSalud: number;
  totalPension: number;
  totalTransporte: number;
  totalMovilidad: number;
}

export function computePayrollTotals(payrollRows: PayrollRow[]): PayrollTotals {
  return payrollRows.reduce<PayrollTotals>(
    (acc, r) => ({
      totalNeto: acc.totalNeto + r.netoPagar,
      totalDevengado: acc.totalDevengado + r.totalDevengado,
      totalDeducciones: acc.totalDeducciones + r.totalDeducciones,
      totalSuplementario: acc.totalSuplementario + r.suplementario,
      totalHoras: Math.round((acc.totalHoras + r.horasTurnos) * 100) / 100,
      totalSalud: acc.totalSalud + r.deduccionSalud,
      totalPension: acc.totalPension + r.deduccionPension,
      totalTransporte: acc.totalTransporte + r.auxTransporte,
      totalMovilidad: acc.totalMovilidad + r.movilidad,
    }),
    {
      totalNeto: 0,
      totalDevengado: 0,
      totalDeducciones: 0,
      totalSuplementario: 0,
      totalHoras: 0,
      totalSalud: 0,
      totalPension: 0,
      totalTransporte: 0,
      totalMovilidad: 0,
    },
  );
}
