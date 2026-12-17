import { Calendar, Clock } from "lucide-react";
import type { ShiftTypeValue } from "@/lib/constants";
import type { WorkLogFormState } from "./useWorkLogForm";

interface DateAndShiftFieldsProps {
  wl: WorkLogFormState;
}

// Fecha y tipo de turno; en fin de semana el coach solo ve PM con novedad autorizada.
export function DateAndShiftFields({ wl }: DateAndShiftFieldsProps) {
  const {
    register,
    errors,
    watchedShiftType,
    handleShiftChange,
    isWeekendOrHoliday,
    isCoach,
    watchedAuthorizedNovedad,
  } = wl;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          Fecha del Turno *
        </label>
        <input
          type="date"
          {...register("date")}
          className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm cursor-pointer"
        />
        {errors.date && (
          <span className="text-red-500 text-xs font-semibold mt-1 block">
            {errors.date.message}
          </span>
        )}
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-slate-400" />
          Tipo de Turno *
        </label>
        <select
          value={watchedShiftType}
          onChange={(e) => handleShiftChange(e.target.value as ShiftTypeValue)}
          className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm cursor-pointer"
        >
          <option value="AM">
            AM (
            {isWeekendOrHoliday
              ? "07:00 a 13:00 - 6 horas"
              : "05:00 a 13:00 - 8 horas"}
            )
          </option>
          {!isCoach || !isWeekendOrHoliday || watchedAuthorizedNovedad ? (
            <option value="PM">
              PM (
              {isWeekendOrHoliday
                ? "13:00 a 21:00 - Novedad / Evento Especial"
                : "13:00 a 21:00 - 8 horas"}
              )
            </option>
          ) : (
            <option value="PM" disabled className="text-slate-400 bg-slate-100">
              PM (Bloqueado FDS - Requiere Autorizar Novedad)
            </option>
          )}
          {(!isCoach || !isWeekendOrHoliday) && (
            <option value="INTERMEDIO">
              INTERMEDIO (10:00 a 18:00 - 8 horas)
            </option>
          )}
          {(!isCoach || !isWeekendOrHoliday) && (
            <option value="PARTIDO">PARTIDO - Coaches (7h 25m)</option>
          )}
          <option value="DESCANSO">
            DESCANSO (Día libre / No laborado - 0h)
          </option>
        </select>
        {errors.shiftType && (
          <span className="text-red-500 text-xs font-semibold mt-1 block">
            {errors.shiftType.message}
          </span>
        )}
      </div>
    </div>
  );
}
