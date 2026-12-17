import { Sparkles } from "lucide-react";
import type { WorkLogFormState } from "./useWorkLogForm";

interface NovedadToggleProps {
  wl: WorkLogFormState;
}

// Casilla para autorizar un turno PM de coach en fin de semana o festivo.
export function NovedadToggle({ wl }: NovedadToggleProps) {
  const {
    watchedAuthorizedNovedad,
    setValue,
    handleShiftChange,
    watchedShiftType,
  } = wl;
  return (
    <div
      className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
        watchedAuthorizedNovedad
          ? "bg-amber-50/95 border-amber-300 text-amber-950 shadow-xs"
          : "bg-slate-50 border-slate-200 text-slate-700"
      }`}
    >
      <div className="flex items-start gap-2.5">
        <Sparkles
          className={`w-4 h-4 shrink-0 mt-0.5 ${
            watchedAuthorizedNovedad ? "text-amber-600" : "text-slate-400"
          }`}
        />
        <div className="text-xs">
          <p className="font-bold flex items-center gap-1.5">
            Horario de Fin de Semana: Turno AM (07:00 a 13:00)
            {watchedAuthorizedNovedad && (
              <span className="px-2 py-0.2 bg-amber-200 text-amber-900 rounded-full text-[10px] font-black uppercase">
                Novedad Autorizada
              </span>
            )}
          </p>
          <p className="text-[11px] opacity-80 mt-0.5 leading-relaxed">
            En fines de semana y festivos el gimnasio abre en la tarde para
            entrenamiento libre (sin coach). Marca esta casilla si este coach
            debe laborar en la tarde por un evento especial.
          </p>
        </div>
      </div>

      <label className="flex items-center gap-2 cursor-pointer shrink-0 bg-white px-3 py-2 rounded-lg border border-slate-300 hover:border-amber-400 shadow-xs transition-colors">
        <input
          type="checkbox"
          checked={Boolean(watchedAuthorizedNovedad)}
          onChange={(e) => {
            const checked = e.target.checked;
            setValue("authorizedNovedad", checked);
            if (checked) {
              handleShiftChange("PM");
            } else if (watchedShiftType === "PM") {
              handleShiftChange("AM");
            }
          }}
          className="w-4 h-4 text-amber-600 border-slate-300 rounded focus:ring-amber-500 cursor-pointer"
        />
        <span className="text-xs font-black text-slate-800 select-none">
          Autorizar Novedad (Turno PM)
        </span>
      </label>
    </div>
  );
}
