import { ShiftTypeValue } from "@/lib/constants";

export type FortnightPeriod = "Q1" | "Q2";
export type FortnightStatus = "AL_DIA" | "PENDIENTE" | "PROXIMA";

export interface EmployeeFortnightWorkLog {
  id: string;
  employeeId: string;
  date: string; // YYYY-MM-DD
  shiftType: ShiftTypeValue;
  startTime1: string;
  endTime1: string;
  startTime2: string | null;
  endTime2: string | null;
  hoursWorked: number;
  totalPayment: number;
  isHoliday: boolean;
  isClosed: boolean;
  locationId: string | null;
  locationName: string | null;
  costCenterCode: string | null;
}

export interface EmployeeFortnightStatusItem {
  employeeId: string;
  name: string;
  documentNumber: string;
  role: string;
  baseSalary: number;
  locationId: string | null;
  locationName: string | null;
  costCenterCode: string | null;
  registeredWorkdays: number;
  registeredRestDays: number;
  totalPastDays: number;
  missingDays: string[];
  missingCount: number;
  status: FortnightStatus;
  totalHours: number;
  totalPayment: number;
  workLogs: EmployeeFortnightWorkLog[];
}

export interface EmployeesShiftStatusData {
  fortnightStart: string;
  fortnightEnd: string;
  today: string;
  periodCode: string;
  isPeriodClosed: boolean;
  periodStatus: string;
  employees: EmployeeFortnightStatusItem[];
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function toIsoDateUTC(date: Date | string): string {
  if (typeof date === "string") {
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
    return new Date(date).toISOString().split("T")[0];
  }
  return date.toISOString().split("T")[0];
}

/**
 * Obtiene la fecha/hora actual convertida a la zona horaria oficial de Colombia (America/Bogota).
 */
export function getColombiaDate(referenceDate: Date = new Date()): Date {
  return new Date(referenceDate.toLocaleString("en-US", { timeZone: "America/Bogota" }));
}

/**
 * Formatea una fecha en formato YYYY-MM-DD según la zona horaria America/Bogota.
 */
export function toColombiaIsoDate(referenceDate: Date | string = new Date()): string {
  if (typeof referenceDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(referenceDate)) {
    return referenceDate;
  }
  const base = typeof referenceDate === "string" ? new Date(referenceDate) : referenceDate;
  const bogota = getColombiaDate(base);
  return `${bogota.getFullYear()}-${pad2(bogota.getMonth() + 1)}-${pad2(bogota.getDate())}`;
}

export function getFortnightBounds(
  year: number,
  month: number,
  period: FortnightPeriod
): {
  startDay: number;
  endDay: number;
  fortnightStart: string;
  fortnightEnd: string;
  allDates: string[];
} {
  const startDay = period === "Q1" ? 1 : 16;
  const endDay = period === "Q1" ? 15 : new Date(Date.UTC(year, month, 0)).getUTCDate();

  const ym = `${year}-${pad2(month)}`;
  const allDates: string[] = [];
  for (let d = startDay; d <= endDay; d++) {
    allDates.push(`${ym}-${pad2(d)}`);
  }

  return {
    startDay,
    endDay,
    fortnightStart: allDates[0],
    fortnightEnd: allDates[allDates.length - 1],
    allDates,
  };
}

export function computeEmployeeFortnightMetrics(
  allDates: string[],
  todayIso: string,
  workLogs: EmployeeFortnightWorkLog[],
  employeeCreatedAtIso?: string
): {
  registeredWorkdays: number;
  registeredRestDays: number;
  totalPastDays: number;
  missingDays: string[];
  missingCount: number;
  status: FortnightStatus;
  totalHours: number;
  totalPayment: number;
} {
  const logsByDate = new Map<string, EmployeeFortnightWorkLog[]>();

  let totalHours = 0;
  let totalPayment = 0;

  for (const log of workLogs) {
    const iso = toIsoDateUTC(log.date);
    const list = logsByDate.get(iso) || [];
    list.push(log);
    logsByDate.set(iso, list);
    totalHours += log.hoursWorked;
    totalPayment += log.totalPayment;
  }

  let registeredWorkdays = 0;
  let registeredRestDays = 0;
  let totalPastDays = 0;
  let anyDayInPast = false;
  const missingDays: string[] = [];

  for (const day of allDates) {
    const dayLogs = logsByDate.get(day) || [];
    const hasWorkShift = dayLogs.some((l) => l.shiftType !== "DESCANSO");
    const hasRestShift = !hasWorkShift && dayLogs.some((l) => l.shiftType === "DESCANSO");

    if (hasWorkShift) {
      registeredWorkdays += 1;
    } else if (hasRestShift) {
      registeredRestDays += 1;
    }

    const isPast = day <= todayIso;
    if (isPast) {
      anyDayInPast = true;
      const isOnOrAfterCreation = !employeeCreatedAtIso || day >= employeeCreatedAtIso;
      if (isOnOrAfterCreation) {
        totalPastDays += 1;
        if (dayLogs.length === 0) {
          missingDays.push(day);
        }
      }
    }
  }

  let status: FortnightStatus;
  if (!anyDayInPast) {
    status = "PROXIMA";
  } else if (missingDays.length === 0) {
    status = "AL_DIA";
  } else {
    status = "PENDIENTE";
  }

  return {
    registeredWorkdays,
    registeredRestDays,
    totalPastDays,
    missingDays,
    missingCount: missingDays.length,
    status,
    totalHours: Number(totalHours.toFixed(2)),
    totalPayment: Math.round(totalPayment),
  };
}
