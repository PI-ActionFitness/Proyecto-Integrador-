import { AlertTriangle } from "lucide-react";
import type { ShiftPreview } from "./worklog-rules";

interface OvertimeAlertProps {
  preview: ShiftPreview;
}

export function OvertimeAlert({ preview }: OvertimeAlertProps) {
  return (
    <div className="p-4 rounded-xl bg-red-50 border border-red-300 text-red-900 text-xs flex items-start gap-3 shadow-xs">
      <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
      <div>
        <p className="font-bold text-sm">
          Infracción Legal: Máximo 2 Horas Extras Diarias
        </p>
        <p className="text-xs text-red-700 mt-1 leading-relaxed">
          La jornada ingresada tiene{" "}
          <strong>{preview.overtimeHours}h extras</strong> (duración total{" "}
          {preview.formattedDuration}). El Código Sustantivo del Trabajo de
          Colombia (Art. 22 Ley 50 de 1990) prohíbe terminantemente superar 2
          horas extras en un solo día laboral. Por favor ajusta los horarios
          antes de guardar.
        </p>
      </div>
    </div>
  );
}
