"use client";

import { Pencil, Power, Trash2 } from "lucide-react";
import type { ManagedLocation } from "./location-types";

interface LocationsTableProps {
  locations: ManagedLocation[];
  busyId: string | null;
  onEdit: (loc: ManagedLocation) => void;
  onToggleActive: (loc: ManagedLocation) => void;
  onDelete: (loc: ManagedLocation) => void;
}

export function LocationStatusBadge({ isActive }: { isActive: boolean }) {
  return isActive ? (
    <span className="inline-flex shrink-0 items-center rounded-full border border-money/30 bg-money-soft px-2.5 py-0.5 text-xs font-semibold text-money">
      Activa
    </span>
  ) : (
    <span className="inline-flex shrink-0 items-center rounded-full border border-line bg-surface-2 px-2.5 py-0.5 text-xs font-semibold text-ink-3">
      Inactiva
    </span>
  );
}

const ICON_BUTTON =
  "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink-2 hover:bg-surface-2 hover:text-ink disabled:opacity-50";

function RowActions({ loc, busy, onEdit, onToggleActive, onDelete }: {
  loc: ManagedLocation;
  busy: boolean;
} & Omit<LocationsTableProps, "locations" | "busyId">) {
  const toggleLabel = loc.isActive ? "Desactivar" : "Activar";
  return (
    <div className="inline-flex items-center gap-1.5">
      <button type="button" onClick={() => onEdit(loc)} disabled={busy} className={ICON_BUTTON} title="Editar" aria-label={`Editar ${loc.name}`}>
        <Pencil className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => onToggleActive(loc)}
        disabled={busy}
        className={ICON_BUTTON}
        title={toggleLabel}
        aria-label={`${toggleLabel} ${loc.name}`}
      >
        <Power className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => onDelete(loc)}
        disabled={busy}
        className={`${ICON_BUTTON} text-alert hover:bg-alert-soft hover:text-alert`}
        title="Eliminar"
        aria-label={`Eliminar ${loc.name}`}
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

// Tabla en escritorio y tarjetas en móvil; un solo árbol visible a la vez.
export function LocationsTable({ locations, busyId, ...actions }: LocationsTableProps) {
  return (
    <>
      <ul className="divide-y divide-line sm:hidden">
        {locations.map((loc) => (
          <li key={loc.id} className="space-y-3 p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{loc.name}</p>
                <p className="text-xs tabular-nums text-ink-3">Centro de costos {loc.costCenterCode}</p>
              </div>
              <LocationStatusBadge isActive={loc.isActive} />
            </div>
            <dl className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <dt className="text-ink-3">Empleados activos</dt>
                <dd className="font-semibold tabular-nums text-ink">{loc.activeEmployeesCount ?? 0}</dd>
              </div>
              <div>
                <dt className="text-ink-3">Turnos en la quincena</dt>
                <dd className="font-semibold tabular-nums text-ink">{loc.currentPeriodWorkLogsCount ?? 0}</dd>
              </div>
            </dl>
            <div className="flex justify-end">
              <RowActions loc={loc} busy={busyId === loc.id} {...actions} />
            </div>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
          <caption className="sr-only">Sedes y centros de costos</caption>
          <thead className="border-b border-line bg-surface-2 text-xs font-semibold text-ink-2">
            <tr>
              <th scope="col" className="px-4 py-3">Sede</th>
              <th scope="col" className="px-3 py-3">Centro de costos</th>
              <th scope="col" className="px-3 py-3 text-right">Empleados activos</th>
              <th scope="col" className="px-3 py-3 text-right">Turnos en la quincena</th>
              <th scope="col" className="px-3 py-3">Estado</th>
              <th scope="col" className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {locations.map((loc) => (
              <tr key={loc.id} className="hover:bg-surface-2">
                <th scope="row" className={`px-4 py-3 font-semibold ${loc.isActive ? "text-ink" : "text-ink-3"}`}>
                  {loc.name}
                </th>
                <td className="px-3 py-3 tabular-nums text-ink-2">{loc.costCenterCode}</td>
                <td className="px-3 py-3 text-right tabular-nums text-ink">{loc.activeEmployeesCount ?? 0}</td>
                <td className="px-3 py-3 text-right tabular-nums text-ink">{loc.currentPeriodWorkLogsCount ?? 0}</td>
                <td className="px-3 py-3">
                  <LocationStatusBadge isActive={loc.isActive} />
                </td>
                <td className="px-4 py-3 text-right">
                  <RowActions loc={loc} busy={busyId === loc.id} {...actions} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
