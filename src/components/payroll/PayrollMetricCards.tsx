import { Clock, DollarSign, Sparkles, Users } from "lucide-react";
import type { PayrollTotals } from "./quincenal-calculations";

interface PayrollMetricCardsProps {
  totals: PayrollTotals;
  employeeCount: number;
}

export function PayrollMetricCards({
  totals,
  employeeCount,
}: PayrollMetricCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
        <div>
          <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
            Total Nómina Quincena
          </p>
          <p className="text-2xl font-black text-emerald-600 mt-1">
            ${totals.totalNeto.toLocaleString("es-CO")}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Neto a desembolsar (COP)
          </p>
        </div>
        <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
          <DollarSign className="w-6 h-6 text-emerald-600" />
        </div>
      </div>

      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
        <div>
          <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
            Total Devengados
          </p>
          <p className="text-2xl font-black text-slate-900 mt-1">
            ${totals.totalDevengado.toLocaleString("es-CO")}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Básicos + Turnos + Auxilio
          </p>
        </div>
        <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
          <Sparkles className="w-6 h-6 text-blue-600" />
        </div>
      </div>

      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
        <div>
          <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
            Seguridad Social
          </p>
          <p className="text-2xl font-black text-red-600 mt-1">
            ${totals.totalDeducciones.toLocaleString("es-CO")}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Salud 4% + Pensión 4%
          </p>
        </div>
        <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
          <Users className="w-6 h-6 text-red-600" />
        </div>
      </div>

      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
        <div>
          <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
            Personal Liquidado
          </p>
          <p className="text-2xl font-black text-slate-900 mt-1">
            {employeeCount}{" "}
            <span className="text-xs font-semibold text-slate-400">
              empleados
            </span>
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {Math.round(totals.totalHoras * 100) / 100} hrs suplementarias
          </p>
        </div>
        <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
          <Clock className="w-6 h-6 text-purple-600" />
        </div>
      </div>
    </div>
  );
}
