import { Car } from "lucide-react";
import type { PaySlipForm } from "./usePaySlipForm";

interface MobilityFieldProps {
  form: PaySlipForm;
}

export function MobilityField({ form }: MobilityFieldProps) {
  const { mobilityAllowanceInput, setMobilityAllowanceInput, periodType } =
    form;
  return (
    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
          <Car className="w-3.5 h-3.5 text-blue-600" />
          Auxilio de Movilidad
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
          value={mobilityAllowanceInput}
          onChange={(e) => setMobilityAllowanceInput(e.target.value)}
          className="w-full pl-6 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
          placeholder={periodType === "MES_COMPLETO" ? "238556" : "119278"}
        />
      </div>
      <p className="text-[10px] text-slate-400">
        Sugerido: $
        {periodType === "MES_COMPLETO" ? "238,556 (Mes)" : "119,278 (Quincena)"}{" "}
        COP. No salarial ni prestacional.
      </p>
    </div>
  );
}
