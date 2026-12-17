import { Clock } from "lucide-react";
import type { WorkLogFormState } from "./useWorkLogForm";

interface ScheduleBlockProps {
  wl: WorkLogFormState;
}

export function ScheduleBlock({ wl }: ScheduleBlockProps) {
  const { isDescanso, isPartido, register, errors } = wl;
  return (
    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
      <div className="flex items-center justify-between text-xs font-bold text-slate-700">
        <span className="flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-blue-600" />
          {isDescanso
            ? "Horario No Aplicable (Día de Descanso)"
            : isPartido
              ? "Horario Bloque 1 (Mañana)"
              : "Horario del Turno"}
        </span>
        <span className="text-[11px] text-slate-400 font-mono font-normal">
          {isDescanso ? "00:00 - 0 Horas" : "Entrada y Salida"}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
            Hora Entrada 1
          </label>
          <input
            type="time"
            disabled={isDescanso}
            {...register("startTime1")}
            className={`w-full px-3 py-2 rounded-lg text-sm font-bold shadow-sm ${
              isDescanso
                ? "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed select-none"
                : "bg-white border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            }`}
          />
          {errors.startTime1 && (
            <span className="text-red-500 text-xs font-semibold mt-1 block">
              {errors.startTime1.message}
            </span>
          )}
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
            Hora Salida 1
          </label>
          <input
            type="time"
            disabled={isDescanso}
            {...register("endTime1")}
            className={`w-full px-3 py-2 rounded-lg text-sm font-bold shadow-sm ${
              isDescanso
                ? "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed select-none"
                : "bg-white border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            }`}
          />
          {errors.endTime1 && (
            <span className="text-red-500 text-xs font-semibold mt-1 block">
              {errors.endTime1.message}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
