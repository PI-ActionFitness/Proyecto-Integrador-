import { CalendarCheck } from "lucide-react";
import { formatMultiplier } from "@/lib/legal-parameters";
import type { PaySlipEmployee, PaySlipLegal } from "./payslip-calculations";
import type { PaySlipForm } from "./usePaySlipForm";

interface HolidayFieldProps {
  form: PaySlipForm;
  employee: PaySlipEmployee;
  legal: PaySlipLegal;
}

// Dominicales y festivos con el recargo vigente en el periodo (1.90x o 2.00x).
export function HolidayField({ form, employee, legal }: HolidayFieldProps) {
  const multiplier = legal.holidayMultiplier;
  const multiplierLabel = formatMultiplier(multiplier);
  const {
    holidayMetrics,
    holidayHoursInput,
    setHolidayHoursInput,
    setHolidayPayInput,
    holidayPayInput,
  } = form;
  return (
    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
      <div className="flex items-center justify-between">
        <div>
          <label className="font-bold text-slate-800 flex items-center gap-1.5">
            <CalendarCheck className="w-3.5 h-3.5 text-amber-600" />
            {`DOMINICAL / FESTI (${multiplierLabel})`}
          </label>
          <p className="text-[10px] text-slate-500 font-medium">
            {holidayMetrics.holidayHours} hrs registradas en domingos o festivos
          </p>
        </div>
        <span className="text-[10px] text-emerald-700 font-mono font-bold bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
          Base de Salud y Pensión
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <span className="text-[10px] font-semibold text-slate-600 block mb-1">
            {`Horas dominicales (${multiplierLabel}):`}
          </span>
          <input
            type="number"
            min="0"
            step="any"
            value={holidayHoursInput}
            onChange={(e) => {
              const val = e.target.value;
              setHolidayHoursInput(val);
              const clean = val.replace(/,/g, ".");
              const hrs = parseFloat(clean);
              if (!isNaN(hrs) && hrs >= 0) {
                // Cálculo exacto en punto flotante: horas * (baseSalary / 210) * multiplicador
                const exact = hrs * (employee.baseSalary / 210) * multiplier;
                setHolidayPayInput(String(Math.round(exact)));
              }
            }}
            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
            placeholder="0"
          />
        </div>
        <div>
          <span className="text-[10px] font-semibold text-slate-600 block mb-1">
            Valor liquidado:
          </span>
          <div className="relative">
            <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold">
              $
            </span>
            <input
              type="number"
              min="0"
              step="any"
              value={holidayPayInput}
              onChange={(e) => setHolidayPayInput(e.target.value)}
              className="w-full pl-6 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-amber-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
              placeholder="0"
            />
          </div>
        </div>
      </div>
      <p className="text-[10px] text-slate-400">
        Fórmula exacta: {holidayHoursInput || 0}h x ($
        {(employee.baseSalary / 210).toLocaleString("es-CO", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}
        {`/h) x ${multiplierLabel} = $`}
        {Math.round(
          (parseFloat(holidayHoursInput) || 0) *
            (employee.baseSalary / 210) *
            multiplier,
        ).toLocaleString("es-CO")}{" "}
        COP
      </p>
    </div>
  );
}
