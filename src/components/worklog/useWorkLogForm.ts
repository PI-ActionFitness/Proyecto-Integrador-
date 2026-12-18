"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useToast } from "@/components/ToastProvider";
import {
  EXACT_SHIFTS,
  getShiftScheduleForDate,
  isColombianHolidayOrSunday,
  isNextDayHolidayOrSunday,
  isPartidoAllowedOnDate,
  type ShiftTypeValue,
} from "@/lib/constants";
import { formatMultiplier, getSundayHolidayMultiplier } from "@/lib/legal-parameters";
import { todayInColombia } from "@/lib/colombia-time";
import { toUserErrorMessage } from "@/lib/user-error-message";
import { WorkLogSchema, type WorkLogFormData } from "@/lib/validations";
import type { Employee } from "@/types/payroll";
import {
  buildWorkLogRequestBody,
  computeShiftPreview,
  DEFAULT_AUTHORIZER,
  exceedsDailyOvertime,
  getSubmitLabel,
  getWorkLogValidationError,
  isCoachPmBlocked,
  isSubmitDisabled,
} from "./worklog-rules";

export interface WorkLogLocation {
  id: string;
  name: string;
  costCenterCode: string;
  isActive?: boolean;
}

export interface WorkLogPrefillInput {
  employeeId: string;
  date: string;
  key: number;
}

export interface WorkLogFeedback {
  type: "success" | "error";
  message: string;
}

// Estado del formulario de turnos, reglas operativas y envío. El orden de los hooks es el original.
export function useWorkLogForm(
  employees: Employee[],
  onLogCreated: () => void,
  prefill?: WorkLogPrefillInput | null,
) {
  const toast = useToast();
  const { data: session } = useSession();
  const isEmployee = session?.user?.role === "EMPLOYEE";

  const [locations, setLocations] = useState<WorkLogLocation[]>([]);
  const [locationsLoaded, setLocationsLoaded] = useState(false);
  const [feedback, setFeedback] = useState<WorkLogFeedback | null>(null);

  // Fecha inicial: el día en curso en Colombia (E2.7: antes se usaba UTC y de noche proponía mañana).
  const initialDate = useMemo(() => todayInColombia(), []);
  const initialSchedule = useMemo(
    () => getShiftScheduleForDate("AM", initialDate),
    [initialDate],
  );

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { isSubmitting, errors },
  } = useForm<WorkLogFormData>({
    resolver: zodResolver(WorkLogSchema),
    defaultValues: {
      employeeId: employees[0]?.id || "",
      locationId: employees[0]?.locationId || "",
      date: initialDate,
      shiftType: "AM",
      startTime1: initialSchedule.startTime1,
      endTime1: initialSchedule.endTime1,
      startTime2: EXACT_SHIFTS.PARTIDO.startTime2 || "17:10",
      endTime2: EXACT_SHIFTS.PARTIDO.endTime2 || "20:20",
      authorizedBy: DEFAULT_AUTHORIZER,
      authorizedNovedad: false,
      isExtraDay: false,
    },
  });

  // Observadores de formulario en tiempo real
  const watchedEmployeeId = watch("employeeId");
  const watchedLocationId = watch("locationId");
  const watchedDate = watch("date");
  const watchedShiftType = watch("shiftType");
  const watchedStartTime1 = watch("startTime1");
  const watchedEndTime1 = watch("endTime1");
  const watchedStartTime2 = watch("startTime2");
  const watchedEndTime2 = watch("endTime2");
  watch("authorizedBy"); // Mantiene la suscripción original al campo (re-render al editarlo).
  const watchedAuthorizedNovedad = watch("authorizedNovedad");
  const watchedIsExtraDay = watch("isExtraDay");

  // Cargar solo Sedes activas disponibles de la empresa
  useEffect(() => {
    fetch("/api/locations?activeOnly=true")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          const activeOnly = data.filter(
            (loc: WorkLogLocation) => loc.isActive !== false,
          );
          setLocations(activeOnly);
          if (activeOnly.length > 0 && !watchedLocationId) {
            setValue("locationId", activeOnly[0].id);
          }
        }
      })
      .catch((err) => console.error("Error al cargar sedes:", err))
      .finally(() => setLocationsLoaded(true));
  }, [setValue, watchedLocationId]);

  // Si es empleado, fijar obligatoriamente la autorización
  useEffect(() => {
    if (isEmployee) {
      setValue("authorizedBy", DEFAULT_AUTHORIZER);
    }
  }, [isEmployee, setValue]);

  // Empleado seleccionado
  const selectedEmployee = useMemo(() => {
    return (
      employees.find((e) => e.id === watchedEmployeeId) || employees[0] || null
    );
  }, [employees, watchedEmployeeId]);

  // Sincronizar selección inicial de empleado y su sede
  useEffect(() => {
    if (employees.length > 0 && !watchedEmployeeId) {
      const first = employees[0];
      setValue("employeeId", first.id);
      if (first.locationId) {
        setValue("locationId", first.locationId);
      }
    }
  }, [employees, watchedEmployeeId, setValue]);

  // Precarga rápida desde día faltante (panel admin / vista empleado)
  useEffect(() => {
    if (!prefill) return;
    setValue("employeeId", prefill.employeeId, { shouldValidate: true, shouldDirty: true });
    setValue("date", prefill.date, { shouldValidate: true, shouldDirty: true });
    const found = employees.find((e) => e.id === prefill.employeeId);
    if (found?.locationId) {
      setValue("locationId", found.locationId, { shouldValidate: true, shouldDirty: true });
    }
  }, [prefill, employees, setValue]);

  // Detección automática de Festivo o Domingo (y día siguiente para cruces de medianoche)
  const holidayStatus = useMemo(
    () => isColombianHolidayOrSunday(watchedDate || initialDate),
    [watchedDate, initialDate],
  );
  const isHoliday = holidayStatus.isHoliday;
  const isNextDayHoliday = useMemo(
    () => isNextDayHolidayOrSunday(watchedDate || initialDate),
    [watchedDate, initialDate],
  );
  const isWeekendOrHoliday =
    holidayStatus.isSaturday ||
    holidayStatus.isSunday ||
    holidayStatus.isHoliday;

  // Actualizar automáticamente los horarios cuando cambia fecha o tipo de turno
  const handleShiftChange = (newShift: ShiftTypeValue) => {
    setValue("shiftType", newShift);
    const schedule = getShiftScheduleForDate(
      newShift,
      watchedDate || initialDate,
    );
    setValue("startTime1", schedule.startTime1);
    setValue("endTime1", schedule.endTime1);
    if (newShift === "PARTIDO") {
      setValue("startTime2", schedule.startTime2 || "17:10");
      setValue("endTime2", schedule.endTime2 || "20:20");
    }
  };

  const handleEmployeeChange = (newEmpId: string) => {
    setValue("employeeId", newEmpId);
    const found = employees.find((e) => e.id === newEmpId);
    if (found?.locationId) {
      setValue("locationId", found.locationId);
    }
  };

  const isPartido = watchedShiftType === "PARTIDO";
  const isDescanso = watchedShiftType === "DESCANSO";
  const isCoach =
    selectedEmployee?.role === "COACH" ||
    selectedEmployee?.role === "COACH_PRO";

  const isAssignedLocationInactive = useMemo(() => {
    if (!locationsLoaded || !selectedEmployee?.locationId) return false;
    return !locations.some((loc) => loc.id === selectedEmployee.locationId);
  }, [locationsLoaded, selectedEmployee, locations]);

  // Validación operativa de turno partido (solo lunes a viernes)
  const partidoValidation = useMemo(
    () => isPartidoAllowedOnDate(watchedDate || initialDate),
    [watchedDate, initialDate],
  );

  // Horario Único de Fin de Semana (Coaches)
  useEffect(() => {
    if (isCoach && isWeekendOrHoliday) {
      if (
        !watchedAuthorizedNovedad &&
        (watchedShiftType === "PM" ||
          watchedShiftType === "PARTIDO" ||
          watchedShiftType === "INTERMEDIO")
      ) {
        handleShiftChange("AM");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- se conservan las dependencias originales
  }, [isCoach, isWeekendOrHoliday, watchedAuthorizedNovedad, watchedShiftType]);

  useEffect(() => {
    if (!isWeekendOrHoliday) {
      setValue("authorizedNovedad", false);
    }
  }, [isWeekendOrHoliday, setValue]);

  const activeSalary = selectedEmployee?.baseSalary || 0;

  const preview = useMemo(
    () =>
      computeShiftPreview({
        hasEmployee: Boolean(selectedEmployee),
        activeSalary,
        isDescanso,
        isPartido,
        startTime1: watchedStartTime1,
        endTime1: watchedEndTime1,
        startTime2: watchedStartTime2,
        endTime2: watchedEndTime2,
        isHoliday,
        isNextDayHoliday,
        shiftDate: watchedDate || initialDate,
      }),
    [
      activeSalary,
      selectedEmployee,
      watchedStartTime1,
      watchedEndTime1,
      watchedStartTime2,
      watchedEndTime2,
      isPartido,
      isDescanso,
      isHoliday,
      isNextDayHoliday,
      watchedDate,
      initialDate,
    ],
  );

  const onSubmit = async (data: WorkLogFormData) => {
    if (!selectedEmployee) {
      setFeedback({
        type: "error",
        message: "Selecciona un empleado primero.",
      });
      return;
    }

    if (isAssignedLocationInactive) {
      setFeedback({
        type: "error",
        message:
          "La sede asignada a este colaborador está inactiva. Un administrador debe reasignarlo a una sede activa antes de registrar turnos.",
      });
      return;
    }

    const validationError = getWorkLogValidationError(data, {
      isPartido,
      isCoach,
      isWeekendOrHoliday,
      preview,
    });
    if (validationError) {
      setFeedback({ type: "error", message: validationError });
      return;
    }

    setFeedback(null);

    try {
      const res = await fetch("/api/work-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          buildWorkLogRequestBody(data, {
            employeeId: selectedEmployee.id,
            isDescanso,
            isPartido,
            isHoliday,
          }),
        ),
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(
          resData.error ||
            "Ocurrió un error al registrar el turno, intenta de nuevo",
        );
      }

      toast.success("¡Turno registrado exitosamente!");
      setFeedback({
        type: "success",
        message: `¡Turno ${data.shiftType} registrado! Duración: ${resData.calculation.formattedDuration} | Total: $${resData.workLog.totalPayment.toLocaleString("es-CO")} COP`,
      });
      setValue("isExtraDay", false); // Cada turno decide; no arrastrar la marca
      onLogCreated();
    } catch (err) {
      const msg = toUserErrorMessage(err);
      setFeedback({ type: "error", message: msg });
      toast.error(msg);
    }
  };

  const submitState = {
    isSubmitting,
    hasEmployee: Boolean(selectedEmployee),
    isPartido,
    partidoAllowed: partidoValidation.allowed,
    coachPmBlocked: isCoachPmBlocked(
      isCoach,
      isWeekendOrHoliday,
      watchedShiftType,
      watchedAuthorizedNovedad,
    ),
    overtimeExceeded: exceedsDailyOvertime(preview),
  };

  return {
    employees,
    isEmployee,
    locations,
    feedback,
    register,
    errors,
    setValue,
    submit: handleSubmit(onSubmit),
    watchedEmployeeId,
    watchedDate,
    watchedShiftType,
    watchedAuthorizedNovedad,
    watchedIsExtraDay,
    selectedEmployee,
    holidayStatus,
    isHoliday,
    holidayMultiplierLabel: formatMultiplier(getSundayHolidayMultiplier(watchedDate || initialDate)),
    isWeekendOrHoliday,
    handleShiftChange,
    handleEmployeeChange,
    isPartido,
    isDescanso,
    isCoach,
    isAssignedLocationInactive,
    partidoValidation,
    activeSalary,
    preview,
    submitDisabled: isSubmitDisabled(submitState) || isAssignedLocationInactive,
    submitLabel: isAssignedLocationInactive
      ? "Sede inactiva — requiere reasignación"
      : getSubmitLabel(submitState),
  };
}

export type WorkLogFormState = ReturnType<typeof useWorkLogForm>;
