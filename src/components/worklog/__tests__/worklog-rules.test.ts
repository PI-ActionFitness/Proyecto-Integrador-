import { describe, expect, it } from "vitest";
import type { WorkLogFormData } from "@/lib/validations";
import {
  buildWorkLogRequestBody,
  computeShiftPreview,
  exceedsDailyOvertime,
  getSubmitLabel,
  getWorkLogValidationError,
  isCoachPmBlocked,
  isSubmitDisabled,
  type ShiftPreview,
  type SubmitButtonState,
} from "../worklog-rules";

const data: WorkLogFormData = {
  employeeId: "e1",
  locationId: "l1",
  date: "2026-12-16", // miércoles hábil
  shiftType: "AM",
  startTime1: "05:00",
  endTime1: "13:00",
  startTime2: "17:10",
  endTime2: "20:20",
  authorizedBy: "  Gerencia  ",
  authorizedNovedad: false,
};

const ctx = { isPartido: false, isCoach: false, isWeekendOrHoliday: false, preview: null };

describe("isCoachPmBlocked", () => {
  it("bloquea PM de coach en fin de semana sin novedad", () => {
    expect(isCoachPmBlocked(true, true, "PM", false)).toBe(true);
    expect(isCoachPmBlocked(true, true, "PM", true)).toBe(false);
    expect(isCoachPmBlocked(true, false, "PM", false)).toBe(false);
    expect(isCoachPmBlocked(false, true, "PM", false)).toBe(false);
    expect(isCoachPmBlocked(true, true, "AM", false)).toBe(false);
  });
});

describe("exceedsDailyOvertime", () => {
  it("más de 2 horas extra excede el límite", () => {
    expect(exceedsDailyOvertime({ overtimeHours: 2 })).toBe(false);
    expect(exceedsDailyOvertime({ overtimeHours: 2.5 })).toBe(true);
    expect(exceedsDailyOvertime(null)).toBe(false);
  });
});

describe("getWorkLogValidationError", () => {
  it("acepta un turno válido", () => {
    expect(getWorkLogValidationError(data, ctx)).toBeNull();
  });

  it("exige quien autoriza antes que cualquier otra regla", () => {
    expect(
      getWorkLogValidationError({ ...data, authorizedBy: "   ", shiftType: "PM" }, { ...ctx, isCoach: true, isWeekendOrHoliday: true }),
    ).toBe("Indica el nombre de la persona que autoriza.");
  });

  it("rechaza el turno partido en sábado", () => {
    const msg = getWorkLogValidationError({ ...data, date: "2026-12-19" }, { ...ctx, isPartido: true });
    expect(msg).toBeTruthy();
  });

  it("rechaza PM de coach en fin de semana sin novedad", () => {
    expect(
      getWorkLogValidationError({ ...data, shiftType: "PM" }, { ...ctx, isCoach: true, isWeekendOrHoliday: true }),
    ).toContain("no hay servicio de coach en la tarde");
  });

  it("rechaza más de 2 horas extra", () => {
    const preview = { overtimeHours: 3 } as ShiftPreview;
    expect(getWorkLogValidationError(data, { ...ctx, preview })).toContain("El turno tiene 3 horas extras");
  });
});

describe("buildWorkLogRequestBody", () => {
  it("recorta quien autoriza y anula el bloque 2 fuera de PARTIDO", () => {
    expect(buildWorkLogRequestBody(data, { employeeId: "e1", isDescanso: false, isPartido: false, isHoliday: false })).toEqual({
      employeeId: "e1",
      locationId: "l1",
      date: "2026-12-16",
      shiftType: "AM",
      startTime1: "05:00",
      endTime1: "13:00",
      startTime2: null,
      endTime2: null,
      authorizedBy: "Gerencia",
      authorizedNovedad: false,
      isExtraDay: false,
      isHoliday: false,
    });
  });

  it("DESCANSO envía 00:00 y conserva el orden de claves", () => {
    const body = buildWorkLogRequestBody({ ...data, shiftType: "DESCANSO" }, { employeeId: "e1", isDescanso: true, isPartido: false, isHoliday: true });
    expect(body.startTime1).toBe("00:00");
    expect(body.endTime1).toBe("00:00");
    expect(Object.keys(body)).toEqual([
      "employeeId", "locationId", "date", "shiftType", "startTime1", "endTime1",
      "startTime2", "endTime2", "authorizedBy", "authorizedNovedad", "isExtraDay", "isHoliday",
    ]);
  });
});

describe("computeShiftPreview", () => {
  const base = {
    hasEmployee: true, activeSalary: 1_750_905, isDescanso: false, isPartido: false,
    startTime1: "05:00", endTime1: "13:00", startTime2: null, endTime2: null, isHoliday: false, isNextDayHoliday: false,
  };

  it("sin empleado o sin salario no hay vista previa", () => {
    expect(computeShiftPreview({ ...base, hasEmployee: false })).toBeNull();
    expect(computeShiftPreview({ ...base, activeSalary: 0 })).toBeNull();
  });

  it("DESCANSO vale cero", () => {
    expect(computeShiftPreview({ ...base, isDescanso: true })).toMatchObject({ hoursWorked: 0, totalPayment: 0, formattedDuration: "0 horas" });
  });

  it("un turno AM de 8 horas no tiene extras", () => {
    expect(computeShiftPreview(base)).toMatchObject({ hoursWorked: 8, overtimeHours: 0 });
  });
});

describe("botón de guardar", () => {
  const ok: SubmitButtonState = {
    isSubmitting: false, hasEmployee: true, isPartido: false, partidoAllowed: true, coachPmBlocked: false, overtimeExceeded: false,
  };

  it("habilitado y con texto por defecto cuando todo es válido", () => {
    expect(isSubmitDisabled(ok)).toBe(false);
    expect(getSubmitLabel(ok)).toBe("Guardar Registro de Turno");
  });

  it("las horas extra deshabilitan sin cambiar el texto", () => {
    expect(isSubmitDisabled({ ...ok, overtimeExceeded: true })).toBe(true);
    expect(getSubmitLabel({ ...ok, overtimeExceeded: true })).toBe("Guardar Registro de Turno");
  });

  it("prioriza el texto de guardando, luego partido y luego PM de coach", () => {
    expect(getSubmitLabel({ ...ok, isSubmitting: true, isPartido: true, partidoAllowed: false })).toBe("Guardando...");
    expect(getSubmitLabel({ ...ok, isPartido: true, partidoAllowed: false, coachPmBlocked: true })).toBe("Turno no permitido en fin de semana");
    expect(getSubmitLabel({ ...ok, coachPmBlocked: true })).toBe("Turno PM no permitido (Requiere Autorizar Novedad)");
  });
});
