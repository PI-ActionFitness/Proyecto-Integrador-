"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Loader2, MapPin, Plus, RotateCcw } from "lucide-react";
import { CURRENT_TENANT } from "@/lib/tenant";
import {
  DeleteLocationDialog,
  EditLocationModal,
  LocationsTable,
  NewLocationModal,
  useLocationsAdmin,
  type ManagedLocation,
} from "@/components/locations";

const PRIMARY_BUTTON =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover";

export default function AdminLocationsPage() {
  const router = useRouter();
  const { data: session, status } = useSession({
    required: true,
    onUnauthenticated() {
      router.push("/login?callbackUrl=/admin/locations");
    },
  });
  const isAdmin = status === "authenticated" && session?.user?.role === "ADMIN";

  useEffect(() => {
    if (status === "authenticated" && session?.user?.role !== "ADMIN") {
      router.push("/login?callbackUrl=/admin/locations&error=AccessDenied");
    }
  }, [status, session?.user?.role, router]);

  const { locations, loading, fetchError, busyId, reload, toggleActive, remove } = useLocationsAdmin(isAdmin);
  const [isNewOpen, setIsNewOpen] = useState(false);
  const [editing, setEditing] = useState<ManagedLocation | null>(null);
  const [deleting, setDeleting] = useState<ManagedLocation | null>(null);
  const newButtonRef = useRef<HTMLButtonElement>(null);

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <Loader2 className="h-7 w-7 animate-spin text-accent" aria-label="Cargando" />
      </div>
    );
  }

  const activeCount = locations.filter((loc) => loc.isActive).length;
  const openNew = () => setIsNewOpen(true);

  return (
    <main className="min-h-screen bg-canvas py-5 sm:py-8">
      <div className="page-shell min-w-0 space-y-4 sm:space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm text-ink-3">
              {CURRENT_TENANT.name} <span aria-hidden="true">/</span> Configuración
            </p>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-ink">Sedes y centros de costos</h1>
            <p className="text-sm text-ink-2">
              {loading || fetchError
                ? "Sucursales donde se registran turnos y se asigna personal."
                : `${activeCount} de ${locations.length} sedes activas`}
            </p>
          </div>
          <button ref={newButtonRef} type="button" onClick={openNew} className={`${PRIMARY_BUTTON} w-full sm:w-auto`}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nueva sede
          </button>
        </div>

        <section aria-label="Listado de sedes" className="overflow-hidden rounded-xl border border-line bg-surface">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-2 p-12 text-ink-3" role="status">
              <Loader2 className="h-6 w-6 animate-spin text-accent" aria-hidden="true" />
              <p className="text-sm">Cargando sedes…</p>
            </div>
          ) : fetchError ? (
            <div className="space-y-3 p-12 text-center">
              <h2 className="text-base font-semibold text-ink">No se pudieron cargar las sedes</h2>
              <p className="mx-auto max-w-sm text-sm text-alert">{fetchError}</p>
              <button
                type="button"
                onClick={() => void reload()}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line-strong px-4 text-sm font-medium text-ink hover:bg-surface-2"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Reintentar
              </button>
            </div>
          ) : locations.length === 0 ? (
            <div className="space-y-3 p-12 text-center">
              <MapPin className="mx-auto h-8 w-8 text-ink-3" aria-hidden="true" />
              <h2 className="text-base font-semibold text-ink">No tienes sedes registradas todavía</h2>
              <p className="mx-auto max-w-sm text-sm text-ink-2">
                Crea tu primera sede con su código de centro de costos para asignar colaboradores y registrar turnos.
              </p>
              <button type="button" onClick={openNew} className={PRIMARY_BUTTON}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Crear la primera sede
              </button>
            </div>
          ) : (
            <LocationsTable
              locations={locations}
              busyId={busyId}
              onEdit={setEditing}
              onToggleActive={(loc) => void toggleActive(loc)}
              onDelete={setDeleting}
            />
          )}
        </section>
      </div>

      <NewLocationModal
        isOpen={isNewOpen}
        onClose={() => setIsNewOpen(false)}
        onEditExisting={setEditing}
        onCreated={() => void reload()}
      />
      <EditLocationModal location={editing} onClose={() => setEditing(null)} onUpdated={() => void reload()} />
      <DeleteLocationDialog
        location={deleting}
        isDeleting={deleting !== null && busyId === deleting.id}
        fallbackFocusRef={newButtonRef}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          void remove(deleting).then((done) => {
            if (done) setDeleting(null);
          });
        }}
      />
    </main>
  );
}
