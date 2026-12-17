import { AlertCircle, Bus } from "lucide-react";
import type { PaySlipEmployee, PaySlipLegal } from "./payslip-calculations";
import type { PaySlipForm } from "./usePaySlipForm";

interface TransportFieldProps {
  form: PaySlipForm;
  employee: PaySlipEmployee;
  legal: PaySlipLegal;
}

// Auxilio de transporte prorrateado por días; no aplica por encima de 2 SMMLV.
export function TransportField({ form, employee, legal }: TransportFieldProps) {
  const dailyRateText = legal.dailyTransportAllowance.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const {
    isEntitledToTransport,
    transportDaysInput,
    setTransportDaysInput,
    transportDays,
    transportAllowance,
  } = form;
  return (
    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
          <Bus className="w-3.5 h-3.5 text-blue-600" />
          Auxilio de Transporte (Prorrateado)
        </label>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 border border-slate-300">
          Excluido de Salud y Pensión
        </span>
      </div>

      {isEntitledToTransport ? (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-3 items-center">
            <div>
              <label className="text-[10px] font-bold text-slate-600 block mb-1">
                Días de Transporte:
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  max="31"
                  step="1"
                  value={transportDaysInput}
                  onChange={(e) => setTransportDaysInput(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  placeholder="15"
                />
                <span className="absolute right-2.5 top-1.5 text-[10px] text-slate-400 font-medium">
                  días
                </span>
              </div>
            </div>

            <div className="text-right bg-white p-2 border border-emerald-200 rounded-lg">
              <span className="text-[10px] text-slate-500 block">
                $
                {legal.dailyTransportAllowance.toLocaleString("es-CO", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
                /d x {transportDays}d
              </span>
              <span className="text-sm font-black font-mono text-emerald-700">
                ${transportAllowance.toLocaleString("es-CO")} COP
              </span>
            </div>
          </div>
          <p className="text-[10px] text-slate-500 leading-tight">
            {`Tarifa legal: $${dailyRateText}/día ($${legal.transportAllowance.toLocaleString("es-CO")}/30). En caso de faltas o incapacidades, ajuste los días a liquidar.`}
          </p>
        </div>
      ) : (
        <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 space-y-1">
          <div className="flex items-start gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-[11px] font-bold text-amber-900">
                El empleado no tiene derecho a auxilio de transporte por superar
                los 2 SMMLV.
              </p>
              <p className="text-[10px] text-amber-700 mt-0.5">
                Salario base (${employee.baseSalary.toLocaleString("es-CO")})
                &gt; Tope de 2 SMMLV ($
                {legal.transportThreshold.toLocaleString("es-CO")}).
              </p>
            </div>
          </div>
          <div className="text-right font-mono font-bold text-slate-500 text-xs">
            $0 COP
          </div>
        </div>
      )}
    </div>
  );
}
