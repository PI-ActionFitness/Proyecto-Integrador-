import { CalendarPlus, DollarSign, TimerReset } from "lucide-react";
import { BasicSalaryField } from "./BasicSalaryField";
import { CompletarTurnoField } from "./CompletarTurnoField";
import { DisabilityField } from "./DisabilityField";
import { HolidayField } from "./HolidayField";
import { MobilityField } from "./MobilityField";
import { MontaField } from "./MontaField";
import { NightSurchargeField } from "./NightSurchargeField";
import { SupplementField } from "./SupplementField";
import type {
  PaySlipEmployee,
  PaySlipLegal,
  Settlement,
} from "./payslip-calculations";
import { TransportField } from "./TransportField";
import type { PaySlipForm } from "./usePaySlipForm";

interface EarningsColumnProps {
  form: PaySlipForm;
  employee: PaySlipEmployee;
  settlement: Settlement;
  legal: PaySlipLegal;
}

export function EarningsColumn({
  form,
  employee,
  settlement,
  legal,
}: EarningsColumnProps) {
  const { totalEarnings } = settlement;
  return (
    <div className="border border-emerald-200 rounded-xl overflow-hidden bg-white shadow-sm">
      <div className="bg-emerald-600 text-white px-4 py-2.5 flex items-center justify-between">
        <span className="font-bold text-xs uppercase tracking-wider flex items-center gap-1.5">
          <DollarSign className="w-4 h-4" />
          Devengados
        </span>
        <span className="text-xs font-mono font-bold bg-emerald-700 px-2 py-0.5 rounded">
          + Ingresos
        </span>
      </div>

      <div className="p-4 space-y-3.5 text-xs">
        {/* Básico Período (Editable) */}
        <BasicSalaryField form={form} />

        {/* Recargo Nocturno Ordinario (35%) */}
        <NightSurchargeField
          form={form}
          employee={employee}
          settlement={settlement}
        />

        {/* DOMINICAL / FESTI */}
        <HolidayField form={form} employee={employee} legal={legal} />

        {/* Horas extra desde la 8.ª hora del turno */}
        <SupplementField
          id="payslip-overtime"
          icon={TimerReset}
          title="Horas extra"
          hours={form.supplements.overtimeHours}
          hoursLabel="extra (diurnas 1,25×, nocturnas 1,75×)"
          value={form.overtimePayInput}
          onChange={form.setOvertimePayInput}
        />

        {/* Días extra: horas ordinarias que no cubre el salario */}
        {(form.supplements.extraDayHours > 0 || Number(form.extraDayPayInput) > 0) && (
          <SupplementField
            id="payslip-extra-day"
            icon={CalendarPlus}
            title="Días extra (horas ordinarias)"
            hours={form.supplements.extraDayHours}
            hoursLabel="ordinarias de días extra (1,00×)"
            value={form.extraDayPayInput}
            onChange={form.setExtraDayPayInput}
          />
        )}

        {/* AUXILIO DE TRANSPORTE PRORRATEADO POR DÍAS (2026) */}
        <TransportField form={form} employee={employee} legal={legal} />

        {/* AUXILIO DE MOVILIDAD */}
        <MobilityField form={form} />

        {/* Auxilio de Monta (Manual - Depende de Contrato) */}
        <MontaField form={form} />

        {/* COMPLETAR TURNO: HORAS Y VALOR EN COP (PERMITE $0) */}
        <CompletarTurnoField form={form} />

        {/* Incapacidades */}
        <DisabilityField form={form} />

        {/* Subtotal Devengado */}
        <div className="pt-2 border-t-2 border-emerald-100 flex items-center justify-between font-black text-emerald-800 text-sm">
          <span>TOTAL DEVENGADO:</span>
          <span>${totalEarnings.toLocaleString("es-CO")} COP</span>
        </div>
      </div>
    </div>
  );
}
