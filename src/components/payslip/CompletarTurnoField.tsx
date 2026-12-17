import { Clock, Info } from "lucide-react";
import type { PaySlipForm } from "./usePaySlipForm";

interface CompletarTurnoFieldProps {
  form: PaySlipForm;
}

export function CompletarTurnoField({ form }: CompletarTurnoFieldProps) {
  const {
    completarTurnoHours,
    setCompletarTurnoHours,
    completarTurnoValue,
    setCompletarTurnoValue,
  } = form;
  return (
    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-indigo-600" />
          Completar Turno (Constancia y Ajuste)
        </label>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 border border-slate-300">
          Excluido de Salud y Pensión
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <span className="text-[10px] font-semibold text-slate-600 block mb-1">
            Horas a constatar:
          </span>
          <div className="relative">
            <input
              type="number"
              min="0"
              step="1"
              value={completarTurnoHours}
              onChange={(e) => setCompletarTurnoHours(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
              placeholder="15"
            />
            <span className="absolute right-2.5 top-1.5 text-[10px] text-slate-400 font-medium">
              hrs
            </span>
          </div>
        </div>

        <div>
          <span className="text-[10px] font-semibold text-slate-600 block mb-1">
            Valor adicional:
          </span>
          <div className="relative">
            <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold">
              $
            </span>
            <input
              type="number"
              min="0"
              step="any"
              value={completarTurnoValue}
              onChange={(e) => setCompletarTurnoValue(e.target.value)}
              className="w-full pl-6 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
              placeholder="0"
            />
          </div>
        </div>
      </div>

      <p className="text-[10px] text-slate-400 leading-relaxed flex items-center gap-1">
        <Info className="w-3 h-3 shrink-0 text-slate-400" />
        <span>
          Por defecto se imprime como{" "}
          <strong>COMPLETAR TURNO 15.00 $0.00</strong> en el comprobante cuando
          no se ingrese un valor.
        </span>
      </p>
    </div>
  );
}
