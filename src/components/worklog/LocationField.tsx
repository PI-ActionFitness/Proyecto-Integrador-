import { AlertTriangle, MapPin } from "lucide-react";
import type { WorkLogFormState } from "./useWorkLogForm";

interface LocationFieldProps {
  wl: WorkLogFormState;
}

export function LocationField({ wl }: LocationFieldProps) {
  const { register, locations, errors, isAssignedLocationInactive } = wl;
  return (
    <div>
      <label className="text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
        <MapPin className="w-3.5 h-3.5 text-amber-500" />
        Sede donde se laboró el turno *
      </label>
      <select
        {...register("locationId")}
        className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-sm cursor-pointer"
      >
        {locations.length === 0 ? (
          <option value="">Cargando sedes de Barranquilla...</option>
        ) : (
          locations.map((loc) => (
            <option key={loc.id} value={loc.id}>
              {loc.name} — Centro de Costos: {loc.costCenterCode}
            </option>
          ))
        )}
      </select>
      {errors.locationId && (
        <span className="text-red-500 text-xs font-semibold mt-1 block">
          {errors.locationId.message}
        </span>
      )}
      {isAssignedLocationInactive && (
        <div className="mt-2 p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            <strong>Sede inactiva:</strong> La sede asignada a este colaborador fue desactivada. Un administrador debe reasignarlo a una sede activa antes de registrar turnos.
          </span>
        </div>
      )}
    </div>
  );
}
