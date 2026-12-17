import { AlertCircle } from "lucide-react";

interface PartidoRestrictionAlertProps {
  watchedDate: string;
}

export function PartidoRestrictionAlert({
  watchedDate,
}: PartidoRestrictionAlertProps) {
  return (
    <div className="p-4 rounded-xl bg-red-50 border border-red-300 text-red-900 text-xs flex items-start gap-3 shadow-xs">
      <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
      <div>
        <p className="font-bold text-sm text-red-900">
          Restricción Operativa Action Fitness
        </p>
        <p className="text-xs text-red-700 mt-1 font-semibold leading-relaxed">
          Los turnos partidos solo se laboran de lunes a viernes.
        </p>
        <p className="text-[11px] text-red-600 mt-0.5">
          La fecha seleccionada ({watchedDate}) corresponde a fin de semana o
          día festivo oficial.
        </p>
      </div>
    </div>
  );
}
