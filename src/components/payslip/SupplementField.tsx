import type { LucideIcon } from "lucide-react";

interface SupplementFieldProps {
  id: string;
  icon: LucideIcon;
  title: string;
  hours: number;
  hoursLabel: string;
  value: string;
  onChange: (value: string) => void;
}

// Concepto suplementario calculado desde los turnos, con el valor ajustable por la gerencia.
export function SupplementField({ id, icon: Icon, title, hours, hoursLabel, value, onChange }: SupplementFieldProps) {
  return (
    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <label htmlFor={id} className="font-bold text-slate-800 flex items-center gap-1.5">
            <Icon className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
            {title}
          </label>
          <p className="text-[11px] text-slate-500 font-medium">
            {hours} h {hoursLabel}
          </p>
        </div>
        <span className="text-[11px] text-emerald-700 font-bold bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
          Base de salud y pensión
        </span>
      </div>
      <div className="relative">
        <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold" aria-hidden="true">$</span>
        <input
          id={id}
          type="number"
          min="0"
          step="any"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full pl-6 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
          placeholder="0"
        />
      </div>
    </div>
  );
}
