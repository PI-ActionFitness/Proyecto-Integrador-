import type { z } from "zod";
import { calculateShiftWithTimes, type ShiftCalculationResult } from "@/lib/calculations";
import {
  getShiftScheduleForDate,
  isColombianHolidayOrSunday,
  isNextDayHolidayOrSunday,
  isPartidoAllowedOnDate,
  PAYROLL_CONSTANTS,
  type ShiftTypeValue,
} from "@/lib/constants";

// Reglas y cálculo de un turno, comunes a POST y PUT de /api/work-logs (C4/E2.3). Sin Prisma ni HTTP.

export interface ShiftTimes {
  startTime1: string;
  endTime1: string;
  startTime2: string | null;
  endTime2: string | null;
}

export interface WorkLogDraft {
  employee: { baseSalary: number; role: string };
  date: string | Date;
  shiftType: ShiftTypeValue;
  startTime1?: string | null;
  endTime1?: string | null;
  startTime2?: string | null;
  endTime2?: string | null;
  authorizedNovedad?: boolean;
}

export interface ExistingShift extends ShiftTimes {
  id: string;
  shiftType: string;
  hoursWorked: number;
}

export type WorkLogEvaluation =
  | {
      ok: true;
      times: ShiftTimes;
      calculation: ShiftCalculationResult;
      isHoliday: boolean;
      isWeekendOrHoliday: boolean;
    }
  | { ok: false; error: string };

interface TimeInterval {
  start: number;
  end: number;
}

function parseTimeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

export function getShiftIntervals(times: ShiftTimes, isPartido: boolean, isDescanso: boolean): TimeInterval[] {
  const { startTime1: s1, endTime1: e1, startTime2: s2, endTime2: e2 } = times;
  if (isDescanso || (s1 === "00:00" && e1 === "00:00")) return [];
  const toInterval = (s: string, e: string): TimeInterval => {
    const start = parseTimeToMinutes(s);
    let end = parseTimeToMinutes(e);
    if (end <= start) end += 1440; // Cruza medianoche
    return { start, end };
  };
  const intervals = [toInterval(s1, e1)];
  if (isPartido && s2 && e2) intervals.push(toInterval(s2, e2));
  return intervals;
}

function doIntervalsOverlap(a: TimeInterval, b: TimeInterval): boolean {
  return Math.max(a.start, b.start) < Math.min(a.end, b.end);
}

// "YYYY-MM-DD" del turno y límites UTC del día, para consultar los turnos del mismo día.
export function workLogDayBounds(date: string | Date): { dateStr: string; startOfDay: Date; endOfDay: Date } {
  const dateStr = typeof date === "string" ? date.split("T")[0] : date.toISOString().split("T")[0];
  const [y, m, d] = dateStr.split("-").map(Number);
  return {
    dateStr,
    startOfDay: new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0)),
    endOfDay: new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999)),
  };
}

// Primer mensaje legible de un error de Zod 4 (la propiedad es `issues`, no `errors`).
export function firstZodMessage(error: z.ZodError, fallback = "Datos de turno inválidos"): string {
  return error.issues[0]?.message || fallback;
}

function resolveTimes(draft: WorkLogDraft): ShiftTimes {
  const { shiftType, date } = draft;
  if (shiftType === "DESCANSO") {
    return { startTime1: "00:00", endTime1: "00:00", startTime2: null, endTime2: null };
  }
  const defaults = getShiftScheduleForDate(shiftType, date);
  const isPartido = shiftType === "PARTIDO";
  return {
    startTime1: draft.startTime1 || defaults.startTime1,
    endTime1: draft.endTime1 || defaults.endTime1,
    startTime2: isPartido ? draft.startTime2 || defaults.startTime2 || null : null,
    endTime2: isPartido ? draft.endTime2 || defaults.endTime2 || null : null,
  };
}

// Valida y calcula un turno. `sameDayShifts` debe excluir el turno que se está editando.
export function evaluateWorkLog(draft: WorkLogDraft, sameDayShifts: ExistingShift[]): WorkLogEvaluation {
  const { shiftType, date, employee } = draft;

  if (shiftType === "PARTIDO") {
    const partido = isPartidoAllowedOnDate(date);
    if (!partido.allowed) {
      return { ok: false, error: partido.reason || "Los turnos partidos solo se laboran de lunes a viernes" };
    }
  }

  const holiday = isColombianHolidayOrSunday(date);
  const isWeekendOrHoliday = holiday.isSaturday || holiday.isSunday || holiday.isHoliday;
  const isCoach = employee.role === "COACH" || employee.role === "COACH_PRO";
  if (isCoach && isWeekendOrHoliday && shiftType === "PM" && !draft.authorizedNovedad) {
    return {
      ok: false,
      error:
        "Regla operativa Action Fitness: Los sábados, domingos y festivos no hay servicio de coach en la tarde (gimnasio libre). El turno permitido es AM (07:00 a 13:00). Para registrar turno PM debe autorizarse como novedad por evento especial.",
    };
  }

  const times = resolveTimes(draft);
  const calculation = calculateShiftWithTimes(
    employee.baseSalary,
    times.startTime1,
    times.endTime1,
    times.startTime2,
    times.endTime2,
    holiday.isHoliday,
    isNextDayHolidayOrSunday(date),
    date,
  );

  if (calculation.overtimeHours > PAYROLL_CONSTANTS.MAX_DAILY_OVERTIME_HOURS) {
    return {
      ok: false,
      error: `Infracción legal: No está permitido registrar más de 2 horas extras al día según el Código Sustantivo del Trabajo (Art. 22 Ley 50 de 1990). Este turno calcula ${calculation.overtimeHours} horas extras (jornada de ${calculation.formattedDuration}).`,
    };
  }

  const newIntervals = getShiftIntervals(times, shiftType === "PARTIDO", shiftType === "DESCANSO");
  for (const existing of sameDayShifts) {
    const existingIntervals = getShiftIntervals(
      existing,
      existing.shiftType === "PARTIDO",
      existing.shiftType === "DESCANSO",
    );
    if (newIntervals.some((a) => existingIntervals.some((b) => doIntervalsOverlap(a, b)))) {
      return {
        ok: false,
        error:
          "Error: El empleado ya tiene un turno registrado en este horario. No puede estar en dos sedes al mismo tiempo",
      };
    }
  }

  const existingHoursToday = sameDayShifts.reduce((acc, log) => acc + log.hoursWorked, 0);
  const totalDayHours = Math.round((existingHoursToday + calculation.hoursWorked) * 100) / 100;
  const totalDayOvertime = Math.max(
    0,
    Math.round((totalDayHours - PAYROLL_CONSTANTS.STANDARD_SHIFT_HOURS) * 100) / 100,
  );
  if (totalDayOvertime > PAYROLL_CONSTANTS.MAX_DAILY_OVERTIME_HOURS) {
    const { dateStr } = workLogDayBounds(date);
    return {
      ok: false,
      error: `Infracción legal: El empleado ya tiene ${existingHoursToday} horas registradas en esta fecha (${dateStr}). Al sumar este turno registraría un total de ${totalDayHours} horas en el día (${totalDayOvertime}h extras). El Código Sustantivo del Trabajo (Art. 22 Ley 50 de 1990) prohíbe terminantemente exceder 2 horas extras diarias (máximo 10 horas totales por día).`,
    };
  }

  return { ok: true, times, calculation, isHoliday: holiday.isHoliday, isWeekendOrHoliday };
}
