import { Split } from "lucide-react";
import type { WorkLogFormState } from "./useWorkLogForm";

interface PartidoScheduleBlockProps {
  wl: WorkLogFormState;
}

export function PartidoScheduleBlock({ wl }: PartidoScheduleBlockProps) {
  const { register, errors } = wl;
  return (
    <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/40 space-y-2">
      <div className="flex items-center justify-between text-xs font-bold text-amber-900">
        <span className="flex items-center gap-1.5">
          <Split className="w-3.5 h-3.5 text-amber-600" />
          Horario Bloque 2 (Tarde / Coaches)
        </span>
        <span className="text-[11px] text-amber-700 font-mono">
          17:10 a 20:20
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-amber-800 mb-1">
            Hora Entrada 2
          </label>
          <input
            type="time"
            {...register("startTime2")}
            className="w-full px-3 py-2 bg-white border border-amber-300 rounded-lg text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-sm"
          />
          {errors.startTime2 && (
            <span className="text-red-500 text-xs font-semibold mt-1 block">
              {errors.startTime2.message}
            </span>
          )}
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-amber-800 mb-1">
            Hora Salida 2
          </label>
          <input
            type="time"
            {...register("endTime2")}
            className="w-full px-3 py-2 bg-white border border-amber-300 rounded-lg text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-sm"
          />
          {errors.endTime2 && (
            <span className="text-red-500 text-xs font-semibold mt-1 block">
              {errors.endTime2.message}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
