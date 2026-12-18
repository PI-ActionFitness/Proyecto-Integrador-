import { Percent } from "lucide-react";
import type { Settlement } from "./payslip-calculations";
import type { PaySlipForm } from "./usePaySlipForm";

interface DeductionsColumnProps {
  form: PaySlipForm;
  settlement: Settlement;
}

// Base de salud y pensión (IBC), aportes del 4% y otras deducciones manuales.
export function DeductionsColumn({ form, settlement }: DeductionsColumnProps) {
  const { otherDeductions, setOtherDeductions } = form;
  const {
    ibcBase,
    basicNum,
    nightSurchargeNum,
    holidayPayNum,
    overtimePayNum,
    extraDayPayNum,
    disabilityNum,
    healthContribution,
    pensionContribution,
    totalDeductions,
  } = settlement;
  return (
    <div className="border border-red-200 rounded-xl overflow-hidden bg-white shadow-sm flex flex-col">
      <div className="bg-red-600 text-white px-4 py-2.5 flex items-center justify-between">
        <span className="font-bold text-xs uppercase tracking-wider flex items-center gap-1.5">
          <Percent className="w-4 h-4" />
          Deducciones
        </span>
        <span className="text-xs font-mono font-bold bg-red-700 px-2 py-0.5 rounded">
          - Ley Colombiana
        </span>
      </div>

      <div className="p-4 space-y-3.5 text-xs flex-1 flex flex-col justify-between">
        <div className="space-y-3">
          {/* Banner de Base IBC */}
          <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-amber-900 space-y-1">
            <div className="flex items-center justify-between font-bold text-xs">
              <span>BASE DE SALUD Y PENSIÓN:</span>
              <span className="font-mono text-sm text-amber-950 font-black">
                ${ibcBase.toLocaleString("es-CO")} COP
              </span>
            </div>
            <p className="text-[10px] text-amber-800 leading-relaxed">
              Fórmula legal: Básico (${basicNum.toLocaleString("es-CO")}) +
              Recargo Nocturno (${nightSurchargeNum.toLocaleString("es-CO")})
              {holidayPayNum > 0
                ? ` + Dominical/Festi ($${holidayPayNum.toLocaleString("es-CO")})`
                : ""}
              {overtimePayNum > 0
                ? ` + Horas extra ($${overtimePayNum.toLocaleString("es-CO")})`
                : ""}
              {extraDayPayNum > 0
                ? ` + Días extra ($${extraDayPayNum.toLocaleString("es-CO")})`
                : ""}
              {disabilityNum > 0
                ? ` + Incapacidades ($${disabilityNum.toLocaleString("es-CO")})`
                : ""}
              . Transporte y Movilidad quedan totalmente excluidos.
            </p>
          </div>

          {/* Salud EPS 4% */}
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div>
              <p className="font-semibold text-slate-800">Aporte Salud (EPS)</p>
              <p className="text-[11px] text-slate-400">
                4.0% sobre Base de Salud y Pensión
              </p>
            </div>
            <span className="font-bold text-red-600 text-sm font-mono">
              ${healthContribution.toLocaleString("es-CO")}
            </span>
          </div>

          {/* Pensión AFP 4% */}
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div>
              <p className="font-semibold text-slate-800">
                Aporte Pensión (AFP)
              </p>
              <p className="text-[11px] text-slate-400">
                4.0% sobre Base de Salud y Pensión
              </p>
            </div>
            <span className="font-bold text-red-600 text-sm font-mono">
              ${pensionContribution.toLocaleString("es-CO")}
            </span>
          </div>

          {/* Otras deducciones */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Otras Deducciones / Préstamos / Libranzas (Manual)
            </label>
            <div className="relative">
              <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold">
                $
              </span>
              <input
                type="number"
                min="0"
                step="any"
                value={otherDeductions}
                onChange={(e) => setOtherDeductions(e.target.value)}
                className="w-full pl-6 pr-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold"
                placeholder="0"
              />
            </div>
          </div>
        </div>

        {/* Subtotal Deducciones */}
        <div className="pt-2 border-t-2 border-red-100 flex items-center justify-between font-black text-red-800 text-sm mt-4">
          <span>TOTAL DEDUCCIONES:</span>
          <span className="font-mono text-base">
            ${totalDeductions.toLocaleString("es-CO")} COP
          </span>
        </div>
      </div>
    </div>
  );
}
