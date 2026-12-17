"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  MapPin,
  Plus,
  Pencil,
  Power,
  Trash2,
  ArrowLeft,
  Loader2,
  Building2,
  AlertTriangle,
  RotateCcw,
  CheckCircle2,
  X,
} from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import NewLocationModal from "@/components/NewLocationModal";
import EditLocationModal, { ManagedLocation } from "@/components/EditLocationModal";

export default function AdminLocationsPage() {
  const router = useRouter();
  const toast = useToast();
  const { data: session, status } = useSession({
    required: true,
    onUnauthenticated() {
      router.push("/login?callbackUrl=/admin/locations");
    },
  });

  const [locations, setLocations] = useState<ManagedLocation[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [isNewModalOpen, setIsNewModalOpen] = useState<boolean>(false);
  const [editingLocation, setEditingLocation] = useState<ManagedLocation | null>(null);
  const [confirmDeleteLocation, setConfirmDeleteLocation] = useState<ManagedLocation | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const toastRef = useRef(toast);
  toastRef.current = toast;
  const hasShownErrorRef = useRef(false);

  const isAdminAuthenticated =
    status === "authenticated" && session?.user?.role === "ADMIN";

  useEffect(() => {
    if (status === "authenticated" && session?.user?.role !== "ADMIN") {
      router.push("/login?callbackUrl=/admin/locations&error=AccessDenied");
    }
  }, [status, session?.user?.role, router]);

  const fetchLocations = useCallback(async (isManualRetry = false) => {
    setLoading(true);
    setFetchError(null);
    if (isManualRetry) {
      hasShownErrorRef.current = false;
    }
    try {
      const res = await fetch("/api/locations", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Error al consultar las sedes.");
      }
      if (Array.isArray(data)) {
        setLocations(data);
        hasShownErrorRef.current = false;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error al consultar las sedes.";
      setFetchError(msg);
      if (!hasShownErrorRef.current) {
        hasShownErrorRef.current = true;
        toastRef.current.error(msg);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdminAuthenticated) {
      void fetchLocations();
    }
  }, [isAdminAuthenticated, fetchLocations]);

  const handleToggleActive = async (loc: ManagedLocation) => {
    setBusyId(loc.id);
    try {
      const res = await fetch(`/api/locations/${loc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !loc.isActive }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "No se pudo cambiar el estado de la sede.");
      }
      toast.success(
        loc.isActive ? `Sede "${loc.name}" desactivada.` : `Sede "${loc.name}" reactivada.`
      );
      await fetchLocations();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error cambiando el estado.";
      toast.error(msg);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteLocation) return;
    setBusyId(confirmDeleteLocation.id);
    try {
      const res = await fetch(`/api/locations/${confirmDeleteLocation.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 409) {
        toast.error(
          "No se puede eliminar una sede con empleados o turnos. Desactívala en su lugar."
        );
        setConfirmDeleteLocation(null);
        return;
      }
      if (!res.ok || !json.success) {
        throw new Error(json.error || "No se pudo eliminar la sede.");
      }
      toast.success(`Sede "${confirmDeleteLocation.name}" eliminada.`);
      setConfirmDeleteLocation(null);
      await fetchLocations();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error al eliminar la sede.";
      toast.error(msg);
    } finally {
      setBusyId(null);
    }
  };

  if (status === "loading" || !session || session.user.role !== "ADMIN") {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <Loader2 className="w-7 h-7 text-amber-500 animate-spin" />
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 py-6 sm:py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Header */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-900 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Volver al Dashboard</span>
                </Link>
              </div>
              <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight mt-0.5">
                Gestión de Sedes
              </h1>
              <p className="text-xs text-slate-500">
                Administra las sucursales y centros de costos operativos de tu empresa
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsNewModalOpen(true)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs rounded-xl shadow-sm transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva Sede</span>
          </button>
        </div>

        {/* Banner de éxito tras crear/editar sede */}
        {successBanner && (
          <div
            role="status"
            className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center justify-between gap-2 shadow-2xs"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setSuccessBanner(null)}
              className="p-1 rounded-lg text-emerald-700 hover:bg-emerald-100 cursor-pointer"
              aria-label="Cerrar mensaje de éxito"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Tabla de Sedes */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
          {loading ? (
            <div className="p-12 flex flex-col items-center justify-center gap-2 text-slate-500">
              <Loader2 className="w-6 h-6 text-amber-500 animate-spin" />
              <p className="text-xs font-semibold">Cargando sedes de la empresa...</p>
            </div>
          ) : fetchError ? (
            <div className="p-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h2 className="text-sm font-bold text-slate-900">
                No se pudieron cargar las sedes
              </h2>
              <p className="text-xs text-red-700 max-w-sm mx-auto">{fetchError}</p>
              <button
                type="button"
                onClick={() => void fetchLocations(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reintentar</span>
              </button>
            </div>
          ) : locations.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <MapPin className="w-6 h-6" />
              </div>
              <h2 className="text-sm font-bold text-slate-800">
                No tienes sedes registradas todavía
              </h2>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Crea tu primera sede con su código de centro de costos para asignar colaboradores y registrar turnos.
              </p>
              <button
                type="button"
                onClick={() => setIsNewModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs rounded-xl cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Nueva Sede</span>
              </button>
            </div>
          ) : (
            <>
              {/* Vista móvil optimizada (375px+) */}
              <div className="sm:hidden divide-y divide-slate-100">
                {locations.map((loc) => (
                  <article key={loc.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <MapPin
                            className={`w-4 h-4 shrink-0 ${
                              loc.isActive ? "text-amber-500" : "text-slate-400"
                            }`}
                          />
                          <p className="text-sm font-black text-slate-900 truncate">
                            {loc.name}
                          </p>
                        </div>
                        <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                          CC {loc.costCenterCode}
                        </p>
                      </div>
                      {loc.isActive ? (
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200 shrink-0">
                          Activa
                        </span>
                      ) : (
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-black bg-slate-100 text-slate-600 border border-slate-300 shrink-0">
                          Inactiva
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                      <div>
                        <span className="text-[10px] text-slate-500 block">Empleados activos</span>
                        <strong className="font-mono text-slate-900">
                          {loc.activeEmployeesCount ?? 0}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">Turnos período</span>
                        <strong className="font-mono text-slate-900">
                          {loc.currentPeriodWorkLogsCount ?? 0}
                        </strong>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingLocation(loc)}
                        disabled={busyId === loc.id}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 text-xs font-bold hover:bg-blue-50 cursor-pointer inline-flex items-center gap-1"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(loc)}
                        disabled={busyId === loc.id}
                        className="px-3 py-1.5 rounded-lg border border-amber-200 text-amber-800 text-xs font-bold hover:bg-amber-50 cursor-pointer inline-flex items-center gap-1"
                      >
                        <Power className="w-3.5 h-3.5" />
                        <span>{loc.isActive ? "Desactivar" : "Activar"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteLocation(loc)}
                        disabled={busyId === loc.id}
                        className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                        aria-label={`Eliminar móvil ${loc.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              {/* Vista tabla desktop */}
              <div className="hidden sm:block overflow-x-auto">
              <table className="w-full min-w-[700px] text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-900 text-slate-100 uppercase tracking-wider text-[11px] font-bold">
                    <th className="py-3.5 px-4">Nombre</th>
                    <th className="py-3.5 px-3">Centro de costos</th>
                    <th className="py-3.5 px-3 text-center">Empleados activos</th>
                    <th className="py-3.5 px-3 text-center">Turnos período actual</th>
                    <th className="py-3.5 px-3 text-center">Estado</th>
                    <th className="py-3.5 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {locations.map((loc) => (
                    <tr
                      key={loc.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        <div className="flex items-center gap-2">
                          <MapPin
                            className={`w-4 h-4 shrink-0 ${
                              loc.isActive ? "text-amber-500" : "text-slate-400"
                            }`}
                          />
                          <span>{loc.name}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <span className="px-2.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 font-mono font-bold text-slate-700">
                          {loc.costCenterCode}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 text-center font-mono font-bold text-slate-800">
                        {loc.activeEmployeesCount ?? 0}
                      </td>

                      <td className="py-3.5 px-3 text-center font-mono font-bold text-slate-800">
                        {loc.currentPeriodWorkLogsCount ?? 0}
                      </td>

                      <td className="py-3.5 px-3 text-center">
                        {loc.isActive ? (
                          <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200">
                            Activa
                          </span>
                        ) : (
                          <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-black bg-slate-100 text-slate-600 border border-slate-300">
                            Inactiva
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingLocation(loc)}
                            disabled={busyId === loc.id}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 transition-colors cursor-pointer"
                            title="Editar sede"
                            aria-label={`Editar ${loc.name}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleToggleActive(loc)}
                            disabled={busyId === loc.id}
                            className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                              loc.isActive
                                ? "border-amber-200 text-amber-700 hover:bg-amber-50"
                                : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                            }`}
                            title={loc.isActive ? "Desactivar sede" : "Activar sede"}
                            aria-label={`${loc.isActive ? "Desactivar" : "Activar"} ${loc.name}`}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setConfirmDeleteLocation(loc)}
                            disabled={busyId === loc.id}
                            className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                            title="Eliminar sede"
                            aria-label={`Eliminar ${loc.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
      </div>

      {/* Modal Nueva Sede */}
      <NewLocationModal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        onEditExisting={(existingLoc) => {
          setIsNewModalOpen(false);
          setEditingLocation(existingLoc);
        }}
        onCreated={(createdName) => {
          setSuccessBanner(
            createdName
              ? `¡Sede "${createdName}" creada exitosamente!`
              : "¡Sede creada exitosamente!"
          );
          void fetchLocations();
        }}
      />

      {/* Modal Editar Sede */}
      <EditLocationModal
        isOpen={Boolean(editingLocation)}
        location={editingLocation}
        onClose={() => setEditingLocation(null)}
        onUpdated={(updatedName) => {
          setSuccessBanner(
            updatedName
              ? `¡Sede "${updatedName}" actualizada correctamente!`
              : "¡Sede actualizada correctamente!"
          );
          void fetchLocations();
        }}
      />

      {/* Modal Confirmación de Eliminación */}
      {confirmDeleteLocation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-location-confirm-title"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3
                  id="delete-location-confirm-title"
                  className="text-sm font-black text-slate-900"
                >
                  Confirmar eliminación de sede
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  ¿Estás seguro de eliminar permanentemente la sede{" "}
                  <strong>{confirmDeleteLocation.name}</strong> (CC{" "}
                  {confirmDeleteLocation.costCenterCode})? Si tiene empleados o turnos asociados, el sistema bloqueará la eliminación para preservar la auditoría.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConfirmDeleteLocation(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busyId === confirmDeleteLocation.id}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-xl text-xs font-black bg-red-600 hover:bg-red-700 text-white cursor-pointer disabled:opacity-50"
              >
                {busyId === confirmDeleteLocation.id ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
