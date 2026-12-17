import { Sparkles } from "lucide-react";
import type { PaySlipForm } from "./usePaySlipForm";

interface MontaFieldProps {
  form: PaySlipForm;
}

export function MontaField({ form }: MontaFieldProps) {
  const { auxilioMonta, setAuxilioMonta } = form;
  return (
    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          Auxilio de Monta (Manual)
        </label>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 border border-slate-300">
          Excluido de Salud y Pensión
        </span>
      </div>
      <div className="relative">
        <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold">
          $
        </span>
        <input
          type="number"
          min="0"
          step="any"
          value={auxilioMonta}
          onChange={(e) => setAuxilioMonta(e.target.value)}
          className="w-full pl-6 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
          placeholder="0"
        />
      </div>
      <p className="text-[10px] text-slate-400">
        Suma al total devengado, pero no genera deducciones ni afecta la Base de
        Salud y Pensión.
      </p>
    </div>
  );
}
