import { CalendarCheck } from "lucide-react";
import { calculateHourlyRate } from "@/lib/calculations";
import type { PaySlipEmployee, PaySlipLegal } from "./payslip-calculations";
import type { PaySlipForm } from "./usePaySlipForm";

interface HolidayFieldProps {
  form: PaySlipForm;
  employee: PaySlipEmployee;
  legal: PaySlipLegal;
}

// Recargo dominical/festivo: solo el recargo sobre las horas ordinarias que ya paga el salario.
export function HolidayField({ form, employee, legal }: HolidayFieldProps) {
  const surchargeRate = legal.holidayMultiplier - 1;
  const surchargePct = Math.round(surchargeRate * 100);
  const rate = calculateHourlyRate(employee.baseSalary);
  const { supplements, holidayHoursInput, setHolidayHoursInput, setHolidayPayInput, holidayPayInput } = form;
  const hours = parseFloat(String(holidayHoursInput).replace(/,/g, ".")) || 0;

  return (
    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
      <div className="flex items-center justify-between">
        <div>
          <label className="font-bold text-slate-800 flex items-center gap-1.5">
            <CalendarCheck className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
            {`Recargo dominical/festivo (+${surchargePct} %)`}
          </label>
          <p className="text-[11px] text-slate-500 font-medium">
            {supplements.holidayHours} h ordinarias en domingos o festivos
          </p>
        </div>
        <span className="text-[11px] text-emerald-700 font-bold bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
          Base de salud y pensión
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="text-[11px] font-semibold text-slate-600 block mb-1">Horas dominicales:</span>
          <input
            type="number"
            min="0"
            step="any"
            value={holidayHoursInput}
            onChange={(e) => {
              const val = e.target.value;
              setHolidayHoursInput(val);
              const hrs = parseFloat(val.replace(/,/g, "."));
              if (!isNaN(hrs) && hrs >= 0) {
                setHolidayPayInput(String(Math.round(hrs * rate * surchargeRate)));
              }
            }}
            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
            placeholder="0"
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-semibold text-slate-600 block mb-1">Valor liquidado:</span>
          <span className="relative block">
            <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold" aria-hidden="true">$</span>
            <input
              type="number"
              min="0"
              step="any"
              value={holidayPayInput}
              onChange={(e) => setHolidayPayInput(e.target.value)}
              className="w-full pl-6 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-amber-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
              placeholder="0"
            />
          </span>
        </label>
      </div>
      <p className="text-[11px] text-slate-500">
        {`Fórmula: ${hours} h × $${rate.toLocaleString("es-CO", { maximumFractionDigits: 2 })}/h × ${surchargePct} % = $${Math.round(hours * rate * surchargeRate).toLocaleString("es-CO")}`}
      </p>
    </div>
  );
}
