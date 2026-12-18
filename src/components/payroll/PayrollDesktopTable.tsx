import { FileText } from "lucide-react";
import type {
  PayrollRow,
  PayrollTotals,
  QuincenaEmployee,
} from "./quincenal-calculations";

interface PayrollDesktopTableProps {
  payrollRows: PayrollRow[];
  totals: PayrollTotals;
  onOpenPaySlip: (employee: QuincenaEmployee) => void;
}

export function PayrollDesktopTable({
  payrollRows,
  totals,
  onOpenPaySlip,
}: PayrollDesktopTableProps) {
  return (
    <div className="hidden md:block overflow-x-auto">
      <table className="w-full text-left text-xs text-slate-600 whitespace-nowrap">
        <thead className="bg-slate-800 text-slate-100 uppercase tracking-wider text-[11px] font-bold border-b border-slate-700">
          <tr>
            <th className="py-3.5 px-4">Colaborador / Cargo</th>
            <th className="py-3.5 px-3 hidden md:table-cell">Cédula</th>
            <th className="py-3.5 px-3 text-right hidden sm:table-cell">
              Básico Quincena
            </th>
            <th className="py-3.5 px-3 text-right hidden lg:table-cell">
              Recargos y extras
            </th>
            <th className="py-3.5 px-3 text-right hidden lg:table-cell">
              Aux. Transporte
            </th>
            <th className="py-3.5 px-3 text-right hidden lg:table-cell">
              Movilidad
            </th>
            <th className="py-3.5 px-3 text-right hidden sm:table-cell">
              Total Devengado
            </th>
            <th className="py-3.5 px-3 text-right hidden xl:table-cell">
              Salud (4%)
            </th>
            <th className="py-3.5 px-3 text-right hidden xl:table-cell">
              Pensión (4%)
            </th>
            <th className="py-3.5 px-3 text-right hidden md:table-cell">
              Total Deducido
            </th>
            <th className="py-3.5 px-4 text-right">Neto Quincena</th>
            <th className="py-3.5 px-3 text-center">Desprendible</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 font-medium">
          {payrollRows.map((row) => (
            <tr
              key={row.emp.id}
              className="hover:bg-slate-50/80 transition-colors"
            >
              <td className="py-3 px-4">
                <div className="font-bold text-slate-900">{row.emp.name}</div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span
                    className={`inline-block text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                      row.emp.role === "COACH_PRO"
                        ? "bg-amber-100 text-amber-950 border-amber-300 font-extrabold shadow-xs"
                        : row.emp.role === "COACH"
                          ? "bg-purple-100 text-purple-800 border-purple-200"
                          : "bg-slate-100 text-slate-700 border-slate-200"
                    }`}
                  >
                    {row.emp.role}
                  </span>
                  <span className="md:hidden text-[10px] text-slate-400 font-mono">
                    CC: {row.emp.documentNumber}
                  </span>
                </div>
              </td>
              <td className="py-3 px-3 text-slate-500 font-mono text-[11px] hidden md:table-cell">
                {row.emp.documentNumber}
              </td>
              <td className="py-3 px-3 text-right font-mono text-slate-700 hidden sm:table-cell">
                ${row.basicQuincenal.toLocaleString("es-CO")}
              </td>
              <td className="py-3 px-3 text-right font-mono hidden lg:table-cell">
                <div className="font-bold text-blue-600">
                  ${row.suplementario.toLocaleString("es-CO")}
                </div>
                <div className="text-[10px] text-slate-400">
                  {row.turnosCount} turnos ({row.horasTurnos}h)
                </div>
              </td>
              <td className="py-3 px-3 text-right font-mono hidden lg:table-cell">
                <div
                  className={
                    row.auxTransporte > 0
                      ? "font-bold text-emerald-600"
                      : "text-slate-400"
                  }
                >
                  ${row.auxTransporte.toLocaleString("es-CO")}
                </div>
                <div className="text-[10px] text-slate-400">
                  {row.auxTransporte > 0
                    ? `${row.daysForTransport}d quincena`
                    : "Excluido > 2 SMMLV"}
                </div>
              </td>
              <td className="py-3 px-3 text-right font-mono text-slate-700 hidden lg:table-cell">
                ${row.movilidad.toLocaleString("es-CO")}
              </td>
              <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 bg-slate-50/50 hidden sm:table-cell">
                ${row.totalDevengado.toLocaleString("es-CO")}
              </td>
              <td className="py-3 px-3 text-right font-mono text-red-600 hidden xl:table-cell">
                -${row.deduccionSalud.toLocaleString("es-CO")}
              </td>
              <td className="py-3 px-3 text-right font-mono text-red-600 hidden xl:table-cell">
                -${row.deduccionPension.toLocaleString("es-CO")}
              </td>
              <td className="py-3 px-3 text-right font-mono font-bold text-red-700 bg-red-50/30 hidden md:table-cell">
                -${row.totalDeducciones.toLocaleString("es-CO")}
              </td>
              <td className="py-3 px-4 text-right font-mono font-black text-sm text-emerald-700 bg-emerald-50/40">
                ${row.netoPagar.toLocaleString("es-CO")} COP
              </td>
              <td className="py-3 px-3 text-center">
                <button
                  onClick={() => onOpenPaySlip(row.emp)}
                  className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition-colors inline-flex items-center gap-1 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Ver</span>
                </button>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot className="bg-slate-100 font-bold border-t-2 border-slate-300 text-slate-900">
          <tr>
            <td className="py-3.5 px-4 text-slate-900 uppercase text-[11px]">
              TOTALES:
            </td>
            <td className="py-3.5 px-3 hidden md:table-cell"></td>
            <td className="py-3.5 px-3 text-right font-mono hidden sm:table-cell">
              $
              {payrollRows
                .reduce((a, b) => a + b.basicQuincenal, 0)
                .toLocaleString("es-CO")}
            </td>
            <td className="py-3.5 px-3 text-right font-mono text-blue-700 hidden lg:table-cell">
              ${totals.totalSuplementario.toLocaleString("es-CO")}
            </td>
            <td className="py-3.5 px-3 text-right font-mono text-emerald-700 hidden lg:table-cell">
              ${totals.totalTransporte.toLocaleString("es-CO")}
            </td>
            <td className="py-3.5 px-3 text-right font-mono hidden lg:table-cell">
              ${totals.totalMovilidad.toLocaleString("es-CO")}
            </td>
            <td className="py-3.5 px-3 text-right font-mono text-slate-900 font-black hidden sm:table-cell">
              ${totals.totalDevengado.toLocaleString("es-CO")}
            </td>
            <td className="py-3.5 px-3 text-right font-mono text-red-700 hidden xl:table-cell">
              -${totals.totalSalud.toLocaleString("es-CO")}
            </td>
            <td className="py-3.5 px-3 text-right font-mono text-red-700 hidden xl:table-cell">
              -${totals.totalPension.toLocaleString("es-CO")}
            </td>
            <td className="py-3.5 px-3 text-right font-mono text-red-700 font-black hidden md:table-cell">
              -${totals.totalDeducciones.toLocaleString("es-CO")}
            </td>
            <td className="py-3.5 px-4 text-right font-mono text-emerald-800 font-black text-sm">
              ${totals.totalNeto.toLocaleString("es-CO")} COP
            </td>
            <td className="py-3.5 px-3"></td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
