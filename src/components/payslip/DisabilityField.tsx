import { HeartPulse } from "lucide-react";
import type { PaySlipForm } from "./usePaySlipForm";

interface DisabilityFieldProps {
  form: PaySlipForm;
}

export function DisabilityField({ form }: DisabilityFieldProps) {
  const { disabilityPay, setDisabilityPay } = form;
  return (
    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
          <HeartPulse className="w-3.5 h-3.5 text-rose-600" />
          Incapacidades (Manual)
        </label>
        <span className="text-[10px] text-emerald-700 font-mono font-bold bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
          Suma a Base de Salud y Pensión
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
          value={disabilityPay}
          onChange={(e) => setDisabilityPay(e.target.value)}
          className="w-full pl-6 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
          placeholder="0"
        />
      </div>
      <p className="text-[10px] text-slate-400 leading-tight">
        Suma a los Devengados y cotiza Seguridad Social (Salud 4% y Pensión 4%).
      </p>
    </div>
  );
}
