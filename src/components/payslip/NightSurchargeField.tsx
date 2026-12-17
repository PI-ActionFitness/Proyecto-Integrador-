import { Clock } from "lucide-react";
import { calculateNightSurcharge } from "@/lib/calculations";
import type { PaySlipEmployee, Settlement } from "./payslip-calculations";
import type { PaySlipForm } from "./usePaySlipForm";

interface NightSurchargeFieldProps {
  form: PaySlipForm;
  employee: PaySlipEmployee;
  settlement: Settlement;
}

// Recargo nocturno ordinario (35%): horas editables y monto automático o manual.
export function NightSurchargeField({
  form,
  employee,
  settlement,
}: NightSurchargeFieldProps) {
  const {
    nightHoursInput,
    setNightHoursInput,
    setSupplementaryPayInput,
    isManualSurchargeOverride,
    setIsManualSurchargeOverride,
    supplementaryPayInput,
  } = form;
  const { nightHoursNum, nightSurchargeNum } = settlement;
  return (
    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
      <div className="flex items-center justify-between">
        <div>
          <label className="font-bold text-slate-800 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-blue-600" />
            Recargo Nocturno Ordinario (35%)
          </label>
          <p className="text-[10px] text-slate-500 font-medium">
            {nightHoursNum > 0
              ? `${nightHoursNum} hrs nocturnas liquidadas`
              : "Ingresa el número de horas de recargo nocturno"}
          </p>
        </div>
        <span className="text-[10px] text-emerald-700 font-mono font-bold bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
          Base de Salud y Pensión
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Input exclusivo para las Horas de Recargo Nocturno */}
        <div>
          <label className="text-[11px] font-bold text-slate-700 block mb-1">
            Horas de Recargo Nocturno:
          </label>
          <div className="relative">
            <input
              type="number"
              min="0"
              step="any"
              value={nightHoursInput}
              onChange={(e) => {
                const val = e.target.value;
                setNightHoursInput(val);
                const clean = val.replace(/,/g, ".");
                const hrs = parseFloat(clean);
                if (!isNaN(hrs) && hrs >= 0) {
                  const calculated = calculateNightSurcharge(
                    employee.baseSalary,
                    hrs,
                  );
                  setSupplementaryPayInput(String(calculated));
                } else {
                  setSupplementaryPayInput("0");
                }
              }}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Ej. 26"
            />
            <span className="absolute right-3 top-2 text-[11px] font-bold text-slate-400">
              hrs
            </span>
          </div>
        </div>

        {/* Monto calculado automáticamente */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[11px] font-bold text-slate-700">
              Monto Calculado (COP):
            </label>
            <button
              type="button"
              onClick={() =>
                setIsManualSurchargeOverride(!isManualSurchargeOverride)
              }
              className="text-[10px] text-blue-600 hover:text-blue-800 underline font-medium cursor-pointer"
            >
              {isManualSurchargeOverride
                ? "Usar cálculo auto"
                : "Ajuste manual"}
            </button>
          </div>

          {isManualSurchargeOverride ? (
            <div className="relative">
              <span className="absolute left-2.5 top-2 text-slate-400 font-bold">
                $
              </span>
              <input
                type="number"
                min="0"
                step="any"
                value={supplementaryPayInput}
                onChange={(e) => setSupplementaryPayInput(e.target.value)}
                className="w-full pl-6 pr-3 py-2 bg-white border border-amber-300 rounded-lg text-xs font-black text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="0"
              />
            </div>
          ) : (
            <div className="w-full px-3 py-2 bg-blue-50/70 border border-blue-200 rounded-lg text-xs font-black text-blue-900 flex items-center justify-between">
              <span>${nightSurchargeNum.toLocaleString("es-CO")} COP</span>
              <span className="text-[10px] font-bold text-blue-600 bg-white px-2 py-0.5 rounded border border-blue-200">
                35% CST
              </span>
            </div>
          )}
        </div>
      </div>

      <p className="text-[10px] text-slate-500">
        Fórmula legal: {nightHoursNum} hrs x ($
        {(employee.baseSalary / 210).toLocaleString("es-CO", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}
        /hr) x 35% ={" "}
        <strong className="text-slate-900">
          ${nightSurchargeNum.toLocaleString("es-CO")} COP
        </strong>{" "}
        (Suma a Total Devengado y Base de Salud y Pensión)
      </p>
    </div>
  );
}
