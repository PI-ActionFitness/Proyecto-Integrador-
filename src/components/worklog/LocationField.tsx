import { MapPin } from "lucide-react";
import type { WorkLogFormState } from "./useWorkLogForm";

interface LocationFieldProps {
  wl: WorkLogFormState;
}

export function LocationField({ wl }: LocationFieldProps) {
  const { register, locations, errors } = wl;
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
    </div>
  );
}
