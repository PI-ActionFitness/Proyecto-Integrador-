"use client";

import { PAYROLL_CONSTANTS } from "@/lib/constants";
import type { Employee } from "@/types/payroll";
import { AuthorizerField } from "./AuthorizerField";
import { DateAndShiftFields } from "./DateAndShiftFields";
import { EmployeeField } from "./EmployeeField";
import { FeedbackBanner } from "./FeedbackBanner";
import { HolidayBanner } from "./HolidayBanner";
import { LocationField } from "./LocationField";
import { ExtraDayToggle } from "./ExtraDayToggle";
import { NovedadToggle } from "./NovedadToggle";
import { OvertimeAlert } from "./OvertimeAlert";
import { PartidoRestrictionAlert } from "./PartidoRestrictionAlert";
import { PartidoScheduleBlock } from "./PartidoScheduleBlock";
import { ScheduleBlock } from "./ScheduleBlock";
import { ShiftPreviewCard } from "./ShiftPreviewCard";
import { useWorkLogForm } from "./useWorkLogForm";
import { WorkLogFormHeader } from "./WorkLogFormHeader";

export interface WorkLogPrefill {
  employeeId: string;
  date: string;
  key: number;
}

interface WorkLogFormProps {
  employees: Employee[];
  onLogCreated: () => void;
  prefill?: WorkLogPrefill | null;
}

// Registro de turnos con validación operativa y cálculo en tiempo real.
export function WorkLogForm({ employees, onLogCreated, prefill }: WorkLogFormProps) {
  const wl = useWorkLogForm(employees, onLogCreated, prefill);
  const {
    feedback,
    isCoach,
    isWeekendOrHoliday,
    isPartido,
    partidoValidation,
    watchedDate,
    preview,
    isHoliday,
    activeSalary,
  } = wl;

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-4 sm:p-6">
      <WorkLogFormHeader />

      {feedback && <FeedbackBanner feedback={feedback} />}

      <form onSubmit={wl.submit} className="space-y-4">
        {/* Campo Empleado */}
        <EmployeeField wl={wl} />

        {/* Sede de Trabajo (Multi-sede Barranquilla) */}
        <LocationField wl={wl} />

        {/* Cuadrícula de 2 Columnas para Fecha y Turno */}
        <DateAndShiftFields wl={wl} />

        {/* Casilla de Autorizar Novedad */}
        {isCoach && isWeekendOrHoliday && <NovedadToggle wl={wl} />}

        {/* Bloque 1 de Horarios */}
        <ScheduleBlock wl={wl} />

        {/* Bloque 2 de Horarios (Exclusivo para PARTIDO) */}
        {isPartido && <PartidoScheduleBlock wl={wl} />}

        {/* Alerta de restricción para Turnos Partidos */}
        {isPartido && !partidoValidation.allowed && (
          <PartidoRestrictionAlert watchedDate={watchedDate} />
        )}

        {/* Persona que Autoriza */}
        <AuthorizerField wl={wl} />

        {/* Detección Automática de Festivo o Domingo */}
        <HolidayBanner wl={wl} />

        {/* Día extra: el salario no cubre las horas ordinarias de este turno */}
        {wl.watchedShiftType !== "DESCANSO" && (
          <ExtraDayToggle
            value={Boolean(wl.watchedIsExtraDay)}
            onChange={(v) => wl.setValue("isExtraDay", v)}
            isHoliday={isHoliday}
            date={watchedDate}
          />
        )}

        {/* Alerta de exceso de horas extras si supera las 2h diarias */}
        {preview &&
          preview.overtimeHours >
            PAYROLL_CONSTANTS.MAX_DAILY_OVERTIME_HOURS && (
            <OvertimeAlert preview={preview} />
          )}

        {/* Tarjeta de Cálculo en Tiempo Real */}
        {preview && (
          <ShiftPreviewCard
            preview={preview}
            isHoliday={isHoliday}
            activeSalary={activeSalary}
            holidayMultiplierLabel={wl.holidayMultiplierLabel}
          />
        )}

        <button
          type="submit"
          disabled={wl.submitDisabled}
          className="w-full py-3 px-4 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 font-black text-sm rounded-xl transition-all shadow-md shadow-amber-500/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
        >
          {wl.submitLabel}
        </button>
      </form>
    </div>
  );
}
