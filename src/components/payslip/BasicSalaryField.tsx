import type { PaySlipForm } from "./usePaySlipForm";

interface BasicSalaryFieldProps {
  form: PaySlipForm;
}

export function BasicSalaryField({ form }: BasicSalaryFieldProps) {
  const { basicSalaryInput, setBasicSalaryInput, defaultBasic } = form;
  return (
    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="font-bold text-slate-800">
          Sueldo Básico del Período
        </label>
        <span className="text-[10px] text-emerald-700 font-mono font-bold bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
          Base de Salud y Pensión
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
          value={basicSalaryInput}
          onChange={(e) => setBasicSalaryInput(e.target.value)}
          className="w-full pl-6 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
      </div>
      <p className="text-[10px] text-slate-400">
        Sugerido quincenal: ${defaultBasic.toLocaleString("es-CO")} COP
      </p>
    </div>
  );
}
