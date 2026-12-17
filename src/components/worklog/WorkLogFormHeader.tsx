import { Clock } from "lucide-react";

export function WorkLogFormHeader() {
  return (
    <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-100">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
          <Clock className="w-4 h-4 text-blue-600" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
            Registro de Horas y Turnos
          </h2>
          <p className="text-[11px] text-slate-400">
            Ingresa los datos del turno laborado
          </p>
        </div>
      </div>
    </div>
  );
}
