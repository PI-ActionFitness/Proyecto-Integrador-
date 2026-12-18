"use client";

import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { X, Pencil, Hash, Save, AlertCircle } from "lucide-react";
import { LocationUpdateSchema, LocationUpdateFormData } from "@/lib/validations";
import { useToast } from "@/components/ToastProvider";

export interface ManagedLocation {
  id: string;
  companyId?: string;
  name: string;
  costCenterCode: string;
  isActive: boolean;
  activeEmployeesCount?: number;
  currentPeriodWorkLogsCount?: number;
}

interface EditLocationModalProps {
  isOpen: boolean;
  location: ManagedLocation | null;
  onClose: () => void;
  onUpdated: (updatedName?: string) => void;
}

export default function EditLocationModal({
  isOpen,
  location,
  onClose,
  onUpdated,
}: EditLocationModalProps) {
  const toast = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LocationUpdateFormData>({
    resolver: zodResolver(LocationUpdateSchema),
    defaultValues: {
      name: location?.name || "",
      costCenterCode: location?.costCenterCode || "",
      isActive: location?.isActive ?? true,
    },
  });

  useEffect(() => {
    if (location) {
      setServerError(null);
      reset({
        name: location.name,
        costCenterCode: location.costCenterCode,
        isActive: location.isActive,
      });
    }
  }, [location, reset]);

  if (!isOpen || !location) return null;

  const onSubmit = async (data: LocationUpdateFormData) => {
    setServerError(null);
    try {
      const res = await fetch(`/api/locations/${location.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "No se pudo actualizar la sede.");
      }

      const updatedName = json.data?.name || data.name || location.name;
      toast.success(`¡Sede "${updatedName}" actualizada correctamente!`);
      onUpdated(updatedName);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error al actualizar la sede.";
      setServerError(msg);
      toast.error(msg);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-location-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Pencil className="w-4 h-4 text-amber-400" />
            <h3 id="edit-location-modal-title" className="text-sm font-black tracking-tight">
              Editar Sede
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
            aria-label="Cerrar modal editar sede"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-4 sm:p-5 space-y-4">
          {serverError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{serverError}</span>
            </div>
          )}
          <div>
            <label
              htmlFor="edit-location-name"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Nombre de la sede *
            </label>
            <input
              id="edit-location-name"
              type="text"
              {...register("name")}
              className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            {errors.name && (
              <p className="text-red-600 text-xs font-semibold mt-1">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="edit-location-code"
              className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1"
            >
              <Hash className="w-3.5 h-3.5 text-slate-400" />
              Centro de costos *
            </label>
            <input
              id="edit-location-code"
              type="text"
              {...register("costCenterCode")}
              className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            {errors.costCenterCode && (
              <p className="text-red-600 text-xs font-semibold mt-1">
                {errors.costCenterCode.message}
              </p>
            )}
          </div>

          <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
            <div>
              <span className="text-xs font-bold text-slate-800 block">Sede activa</span>
              <span className="text-[11px] text-slate-500">
                Si se desactiva, no admite nuevos turnos ni nuevos empleados.
              </span>
            </div>
            <input
              type="checkbox"
              {...register("isActive")}
              className="w-4 h-4 accent-amber-500 cursor-pointer"
            />
          </label>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-xs disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSubmitting ? "Guardando..." : "Guardar Cambios"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
