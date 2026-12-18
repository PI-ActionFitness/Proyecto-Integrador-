import { FileText } from "lucide-react";
import type { PayrollRow, QuincenaEmployee } from "./quincenal-calculations";

interface PayrollMobileListProps {
  payrollRows: PayrollRow[];
  onOpenPaySlip: (employee: QuincenaEmployee) => void;
}

export function PayrollMobileList({
  payrollRows,
  onOpenPaySlip,
}: PayrollMobileListProps) {
  return (
    <div className="block md:hidden divide-y divide-slate-100">
      {payrollRows.map((row) => (
        <div key={row.emp.id} className="p-3.5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="font-bold text-slate-900 text-sm truncate">
                {row.emp.name}
              </div>
              <p className="text-xs text-slate-500 font-mono mt-0.5">
                C.C. {row.emp.documentNumber} •{" "}
                <span
                  className={`inline-block text-[10px] font-bold px-1.5 py-0.2 rounded border ${
                    row.emp.role === "COACH_PRO"
                      ? "bg-amber-100 text-amber-950 border-amber-300 font-extrabold shadow-xs"
                      : row.emp.role === "COACH"
                        ? "bg-purple-100 text-purple-800 border-purple-200"
                        : "bg-slate-100 text-slate-700 border-slate-200"
                  }`}
                >
                  {row.emp.role}
                </span>
              </p>
            </div>

            <div className="text-right shrink-0">
              <span className="text-[10px] text-slate-400 font-bold uppercase block">
                Neto a Pagar
              </span>
              <span className="text-base font-black text-emerald-600 font-mono">
                ${row.netoPagar.toLocaleString("es-CO")}
              </span>
              <span className="text-[10px] text-slate-400 ml-0.5">COP</span>
            </div>
          </div>

          {/* Resumen Financiero Quincenal */}
          <div className="grid grid-cols-3 gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-center text-xs">
            <div>
              <span className="text-[10px] text-slate-400 block font-semibold">
                Básico 15d
              </span>
              <span className="font-bold text-slate-800">
                ${(row.basicQuincenal / 1000).toFixed(0)}k
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block font-semibold">
                Recargos ({row.turnosCount} turnos)
              </span>
              <span className="font-bold text-blue-600">
                ${(row.suplementario / 1000).toFixed(0)}k
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block font-semibold">
                Deducciones
              </span>
              <span className="font-bold text-red-600">
                -${(row.totalDeducciones / 1000).toFixed(0)}k
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenPaySlip(row.emp)}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 rounded-xl text-xs font-black shadow-xs transition-all cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Ver Desprendible de Nómina</span>
          </button>
        </div>
      ))}
    </div>
  );
}
