import { calculateShiftWithTimes, emptyShiftMinutes } from "@/lib/calculations";
import { isPartidoAllowedOnDate, PAYROLL_CONSTANTS } from "@/lib/constants";
import type { WorkLogFormData } from "@/lib/validations";

export const DEFAULT_AUTHORIZER = "Gerencia / Coordinación Action Fitness";

export type ShiftPreview = ReturnType<typeof calculateShiftWithTimes>;

// Coach en fin de semana o festivo sin novedad autorizada: no hay turno PM.
export function isCoachPmBlocked(
  isCoach: boolean,
  isWeekendOrHoliday: boolean,
  shiftType: string,
  authorizedNovedad: boolean | undefined,
): boolean {
  return (
    isCoach && isWeekendOrHoliday && shiftType === "PM" && !authorizedNovedad
  );
}

// Más de 2 horas extra al día (Art. 22 Ley 50 de 1990).
export function exceedsDailyOvertime(
  preview: { overtimeHours: number } | null,
): boolean {
  return preview
    ? preview.overtimeHours > PAYROLL_CONSTANTS.MAX_DAILY_OVERTIME_HOURS
    : false;
}

export interface ShiftPreviewInputs {
  hasEmployee: boolean;
  activeSalary: number;
  isDescanso: boolean;
  isPartido: boolean;
  startTime1: string | undefined;
  endTime1: string | undefined;
  startTime2: string | null | undefined;
  endTime2: string | null | undefined;
  isHoliday: boolean;
  isNextDayHoliday: boolean;
  shiftDate?: string;
}

// Cálculo en tiempo real con el salario real del empleado; DESCANSO vale cero.
export function computeShiftPreview(
  input: ShiftPreviewInputs,
): ShiftPreview | null {
  if (!input.hasEmployee || input.activeSalary <= 0) return null;
  if (input.isDescanso) {
    return {
      minutes: emptyShiftMinutes(),
      hourlyRate: 0,
      totalMinutes: 0,
      hoursWorked: 0,
      formattedDuration: "0 horas",
      regularHours: 0,
      regularDayHours: 0,
      regularNightHours: 0,
      overtimeHours: 0,
      isHoliday: input.isHoliday,
      multiplierUsed: 0,
      regularPayment: 0,
      regularDayPayment: 0,
      regularNightPayment: 0,
      overtimePayment: 0,
      totalPayment: 0,
    };
  }
  return calculateShiftWithTimes(
    input.activeSalary,
    input.startTime1 || "05:00",
    input.endTime1 || "13:00",
    input.isPartido ? input.startTime2 : null,
    input.isPartido ? input.endTime2 : null,
    input.isHoliday,
    input.isNextDayHoliday,
    input.shiftDate,
  );
}

export interface SubmissionContext {
  isPartido: boolean;
  isCoach: boolean;
  isWeekendOrHoliday: boolean;
  preview: ShiftPreview | null;
}

// Validaciones de negocio al enviar, en el orden original. Devuelve el mensaje o null.
export function getWorkLogValidationError(
  data: WorkLogFormData,
  ctx: SubmissionContext,
): string | null {
  if (!data.authorizedBy?.trim()) {
    return "Indica el nombre de la persona que autoriza.";
  }

  // Validación de Turno Partido: solo lunes a viernes
  if (ctx.isPartido) {
    const validation = isPartidoAllowedOnDate(data.date);
    if (!validation.allowed) {
      return (
        validation.reason ||
        "Los turnos partidos solo se laboran de lunes a viernes"
      );
    }
  }

  // Validación Horario Único de Fin de Semana para Coaches
  if (
    isCoachPmBlocked(
      ctx.isCoach,
      ctx.isWeekendOrHoliday,
      data.shiftType,
      data.authorizedNovedad,
    )
  ) {
    return "Los fines de semana y festivos no hay servicio de coach en la tarde. Marca la casilla 'Autorizar Novedad' si se trata de un evento especial.";
  }

  if (ctx.preview && exceedsDailyOvertime(ctx.preview)) {
    return `Límite legal excedido: El turno tiene ${ctx.preview.overtimeHours} horas extras. La ley laboral colombiana prohíbe registrar más de 2 horas extras al día (máximo 10 horas totales).`;
  }

  return null;
}

export interface RequestContext {
  employeeId: string;
  isDescanso: boolean;
  isPartido: boolean;
  isHoliday: boolean;
}

// Cuerpo del POST /api/work-logs; el orden de las claves es el original.
export function buildWorkLogRequestBody(
  data: WorkLogFormData,
  ctx: RequestContext,
) {
  const s1 = ctx.isDescanso ? "00:00" : data.startTime1;
  const e1 = ctx.isDescanso ? "00:00" : data.endTime1;
  return {
    employeeId: ctx.employeeId,
    locationId: data.locationId || undefined,
    date: data.date,
    shiftType: data.shiftType,
    startTime1: s1,
    endTime1: e1,
    startTime2: ctx.isPartido ? data.startTime2 : null,
    endTime2: ctx.isPartido ? data.endTime2 : null,
    authorizedBy: data.authorizedBy.trim(),
    authorizedNovedad: data.authorizedNovedad,
    isExtraDay: Boolean(data.isExtraDay),
    isHoliday: ctx.isHoliday,
  };
}

export interface SubmitButtonState {
  isSubmitting: boolean;
  hasEmployee: boolean;
  isPartido: boolean;
  partidoAllowed: boolean;
  coachPmBlocked: boolean;
  overtimeExceeded: boolean;
}

export function isSubmitDisabled(s: SubmitButtonState): boolean {
  return (
    s.isSubmitting ||
    !s.hasEmployee ||
    (s.isPartido && !s.partidoAllowed) ||
    s.coachPmBlocked ||
    s.overtimeExceeded
  );
}

// El texto no contempla el exceso de horas extra (comportamiento original).
export function getSubmitLabel(s: SubmitButtonState): string {
  return s.isSubmitting
    ? "Guardando..."
    : s.isPartido && !s.partidoAllowed
      ? "Turno no permitido en fin de semana"
      : s.coachPmBlocked
        ? "Turno PM no permitido (Requiere Autorizar Novedad)"
        : "Guardar Registro de Turno";
}
