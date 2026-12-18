"use client";

import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/ToastProvider";
import {
  DELETE_CONFLICT_MESSAGE,
  type LocationMutationResponse,
  type ManagedLocation,
} from "./location-types";

const LOAD_ERROR = "Error al consultar las sedes.";

async function readJson<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function fetchLocations(): Promise<ManagedLocation[]> {
  const res = await fetch("/api/locations", { cache: "no-store" });
  const data = await readJson<ManagedLocation[] | LocationMutationResponse>(res);
  if (!res.ok || !Array.isArray(data)) {
    throw new Error((data && !Array.isArray(data) && data.error) || LOAD_ERROR);
  }
  return data;
}

// Estado y acciones de /admin/locations: carga, activar/desactivar y eliminar.
export function useLocationsAdmin(enabled: boolean) {
  const toast = useToast();
  const [locations, setLocations] = useState<ManagedLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // El estado solo cambia en los callbacks de la promesa, nunca de forma síncrona.
  const load = useCallback(
    () =>
      fetchLocations().then(
        (data) => {
          setLocations(data);
          setFetchError(null);
          setLoading(false);
        },
        (err: unknown) => {
          const msg = err instanceof Error ? err.message : LOAD_ERROR;
          setFetchError(msg);
          setLoading(false);
          toast.error(msg);
        },
      ),
    [toast],
  );

  useEffect(() => {
    if (enabled) void load();
  }, [enabled, load]);

  const reload = useCallback(() => {
    setLoading(true);
    setFetchError(null);
    return load();
  }, [load]);

  const toggleActive = useCallback(
    async (loc: ManagedLocation) => {
      setBusyId(loc.id);
      try {
        const res = await fetch(`/api/locations/${loc.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isActive: !loc.isActive }),
        });
        const json = await readJson<LocationMutationResponse>(res);
        if (!res.ok || !json?.success) {
          throw new Error(json?.error || "No se pudo cambiar el estado de la sede.");
        }
        toast.success(
          loc.isActive ? `Sede "${loc.name}" desactivada.` : `Sede "${loc.name}" reactivada.`,
        );
        await load();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Error cambiando el estado.");
      } finally {
        setBusyId(null);
      }
    },
    [load, toast],
  );

  // Devuelve true si el diálogo de confirmación debe cerrarse.
  const remove = useCallback(
    async (loc: ManagedLocation): Promise<boolean> => {
      setBusyId(loc.id);
      try {
        const res = await fetch(`/api/locations/${loc.id}`, { method: "DELETE" });
        const json = await readJson<LocationMutationResponse>(res);
        if (res.status === 409) {
          toast.error(DELETE_CONFLICT_MESSAGE);
          return true;
        }
        if (!res.ok || !json?.success) {
          throw new Error(json?.error || "No se pudo eliminar la sede.");
        }
        toast.success(`Sede "${loc.name}" eliminada.`);
        await load();
        return true;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Error al eliminar la sede.");
        return false;
      } finally {
        setBusyId(null);
      }
    },
    [load, toast],
  );

  return { locations, loading, fetchError, busyId, reload, toggleActive, remove };
}
