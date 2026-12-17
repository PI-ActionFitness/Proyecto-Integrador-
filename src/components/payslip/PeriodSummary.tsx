import { Calendar } from "lucide-react";
import type { PaySlipEmployee, PaySlipPeriod } from "./payslip-calculations";
import type { PaySlipForm } from "./usePaySlipForm";

interface PeriodSummaryProps {
  form: PaySlipForm;
  employee: PaySlipEmployee;
  periodLabel: string;
}

// Selector del periodo y datos base: básico mensual, valor hora y turnos del periodo.
export function PeriodSummary({
  form,
  employee,
  periodLabel,
}: PeriodSummaryProps) {
  const {
    periodType,
    setPeriodType,
    hourlyRate,
    supplementaryHours,
    filteredLogs,
    shiftMetrics,
    autoSupplementaryPay,
  } = form;
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-blue-600" />
          Período a Liquidar *
        </label>
        <select
          value={periodType}
          onChange={(e) => setPeriodType(e.target.value as PaySlipPeriod)}
          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:ring-2 focus:ring-blue-500 cursor-pointer"
        >
          <option value="QUINCENA_1">Quincena 1 (01 al 15)</option>
          <option value="QUINCENA_2">Quincena 2 (16 al 30/31)</option>
          <option value="MES_COMPLETO">Mes Completo (01 al 30/31)</option>
        </select>
        <p className="text-[11px] text-slate-500 mt-1 font-medium">
          {periodLabel}
        </p>
      </div>

      <div className="bg-white p-3 rounded-lg border border-slate-200">
        <span className="text-[11px] text-slate-500 font-semibold block">
          BÁSICO MENSUAL
        </span>
        <span className="text-sm font-black text-slate-900">
          ${employee.baseSalary.toLocaleString("es-CO")} COP
        </span>
        <span className="text-[11px] text-slate-400 block mt-0.5">
          Hora: ${Math.round(hourlyRate).toLocaleString("es-CO")} (divisor 210)
        </span>
      </div>

      <div className="bg-white p-3 rounded-lg border border-slate-200">
        <span className="text-[11px] text-slate-500 font-semibold block">
          TURNOS EN EL PERÍODO
        </span>
        <span className="text-sm font-black text-blue-600">
          {Math.round(supplementaryHours * 100) / 100} hrs (
          {filteredLogs.length} turnos)
        </span>
        <span className="text-[11px] text-indigo-600 font-semibold block mt-0.5">
          {shiftMetrics.totalNightMin > 0
            ? `Recargo Nocturno: $${shiftMetrics.nightSurcharge.toLocaleString("es-CO")}`
            : `WorkLog: $${autoSupplementaryPay.toLocaleString("es-CO")}`}
        </span>
      </div>
    </div>
  );
}
