"use client";

import type { RefObject } from "react";
import { LocationDialog } from "./LocationDialog";
import type { ManagedLocation } from "./location-types";

interface DeleteLocationDialogProps {
  location: ManagedLocation | null;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  // Al borrar, la fila desaparece: el foco necesita otro destino.
  fallbackFocusRef?: RefObject<HTMLElement | null>;
}

export function DeleteLocationDialog({
  location,
  isDeleting,
  onCancel,
  onConfirm,
  fallbackFocusRef,
}: DeleteLocationDialogProps) {
  return (
    <LocationDialog
      isOpen={location !== null}
      title="Confirmar eliminación de sede"
      closeLabel="Cancelar eliminación"
      onClose={onCancel}
      fallbackFocusRef={fallbackFocusRef}
    >
      {location && (
        <div className="space-y-4 p-5">
          <p className="text-sm leading-relaxed text-ink-2">
            Vas a eliminar la sede <strong className="text-ink">{location.name}</strong> (centro de costos{" "}
            <span className="tabular-nums">{location.costCenterCode}</span>). Si tiene empleados o turnos, el
            sistema bloqueará la eliminación para conservar la auditoría; en ese caso, desactívala.
          </p>
          <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-10 rounded-lg border border-line px-4 text-sm font-medium text-ink-2 hover:bg-surface-2"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={onConfirm}
              className="min-h-10 rounded-lg bg-(--color-danger) px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              {isDeleting ? "Eliminando…" : "Sí, eliminar"}
            </button>
          </div>
        </div>
      )}
    </LocationDialog>
  );
}
