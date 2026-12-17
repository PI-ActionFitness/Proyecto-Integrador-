import { DollarSign } from "lucide-react";
import { PAYROLL_CONSTANTS } from "@/lib/constants";
import type { ShiftPreview } from "./worklog-rules";

interface ShiftPreviewCardProps {
  preview: ShiftPreview;
  isHoliday: boolean;
  activeSalary: number;
  holidayMultiplierLabel: string;
}

// Cálculo en tiempo real del turno: horas diurnas, nocturnas, extras y total.
export function ShiftPreviewCard({
  preview,
  isHoliday,
  activeSalary,
  holidayMultiplierLabel,
}: ShiftPreviewCardProps) {
  return (
    <div className="mt-4 p-4 rounded-xl bg-slate-900 text-white space-y-3 shadow-md border-l-4 border-orange-600">
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <span className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
          <DollarSign className="w-3.5 h-3.5 text-amber-400" />
          Cálculo en Tiempo Real
        </span>
        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-slate-800 text-amber-300 font-mono font-bold">
          {isHoliday ? `${holidayMultiplierLabel} Festivo` : "1.00x Ordinario"}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        <div>
          <p className="text-slate-400 text-[11px]">Tiempo turno:</p>
          <p className="font-bold text-white text-sm">
            {preview.formattedDuration} ({preview.hoursWorked} hrs)
          </p>
        </div>
        <div>
          <p className="text-slate-400 text-[11px]">Valor hora base:</p>
          <p className="font-bold text-white text-sm">
            $
            {preview.hourlyRate.toLocaleString("es-CO", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}{" "}
            COP
          </p>
          <p className="text-[10px] text-slate-400">
            Básico: ${activeSalary.toLocaleString("es-CO")}
          </p>
        </div>
        <div>
          <p className="text-slate-400 text-[11px]">
            Ordinarias Diurnas (06:00-19:00):
          </p>
          <p className="font-semibold text-emerald-400">
            {preview.regularDayHours}h = $
            {Math.round(preview.regularDayPayment).toLocaleString("es-CO")}
          </p>
        </div>
        <div>
          <p className="text-slate-400 text-[11px]">
            Recargo Nocturno (19:00-06:00):
          </p>
          <p className="font-semibold text-indigo-300">
            {preview.regularNightHours}h (1.35x) = $
            {Math.round(preview.regularNightPayment).toLocaleString("es-CO")}
          </p>
        </div>
        {preview.overtimeHours > 0 && (
          <div className="col-span-2">
            <p className="text-slate-400 text-[11px]">Extras (&gt;8h):</p>
            <p
              className={`font-semibold ${
                preview.overtimeHours >
                PAYROLL_CONSTANTS.MAX_DAILY_OVERTIME_HOURS
                  ? "text-red-400 font-bold"
                  : "text-amber-400"
              }`}
            >
              {preview.overtimeHours}h = $
              {preview.overtimePayment.toLocaleString("es-CO")}
            </p>
          </div>
        )}
      </div>

      <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
        <span className="text-xs text-slate-300 font-bold">
          Total a Pagar Turno:
        </span>
        <span className="text-xl font-black text-amber-400 tracking-tight">
          ${preview.totalPayment.toLocaleString("es-CO")} COP
        </span>
      </div>
    </div>
  );
}
