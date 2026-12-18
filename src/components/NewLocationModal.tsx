"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { X, MapPin, PlusCircle, Hash, AlertCircle, Pencil } from "lucide-react";
import { LocationCreateSchema, LocationCreateFormData } from "@/lib/validations";
import { useToast } from "@/components/ToastProvider";
import type { ManagedLocation } from "@/components/EditLocationModal";

interface NewLocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (createdName?: string) => void;
  onEditExisting?: (location: ManagedLocation) => void;
}

export default function NewLocationModal({
  isOpen,
  onClose,
  onCreated,
  onEditExisting,
}: NewLocationModalProps) {
  const toast = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  const [existingLocation, setExistingLocation] = useState<ManagedLocation | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LocationCreateFormData>({
    resolver: zodResolver(LocationCreateSchema),
    defaultValues: {
      name: "",
      costCenterCode: "",
    },
  });

  if (!isOpen) return null;

  const onSubmit = async (data: LocationCreateFormData) => {
    setServerError(null);
    setExistingLocation(null);
    try {
      const res = await fetch("/api/locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        if (res.status === 409 && json.existing) {
          setExistingLocation(json.existing as ManagedLocation);
        }
        throw new Error(json.error || "No se pudo crear la sede.");
      }

      const createdName = json.data?.name || data.name;
      toast.success(`¡Sede "${createdName}" creada exitosamente!`);
      reset();
      onCreated(createdName);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error al crear la sede.";
      setServerError(msg);
      toast.error(msg);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-location-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-amber-400" />
            <h3 id="new-location-modal-title" className="text-sm font-black tracking-tight">
              Nueva Sede
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
            aria-label="Cerrar modal nueva sede"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-4 sm:p-5 space-y-4">
          {serverError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold space-y-2"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{serverError}</span>
              </div>
              {existingLocation &&
                (onEditExisting ? (
                  <button
                    type="button"
                    onClick={() => {
                      const target = existingLocation;
                      setServerError(null);
                      setExistingLocation(null);
                      onClose();
                      onEditExisting(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3 h-3 text-amber-400" />
                    <span>Ir a editar la sede existente</span>
                  </button>
                ) : (
                  <Link
                    href={`/admin/locations?search=${encodeURIComponent(existingLocation.name)}`}
                    onClick={onClose}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold transition-colors"
                  >
                    <Pencil className="w-3 h-3 text-amber-400" />
                    <span>Ir a editar la sede existente</span>
                  </Link>
                ))}
            </div>
          )}
          <div>
            <label
              htmlFor="new-location-name"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Nombre de la sede *
            </label>
            <input
              id="new-location-name"
              type="text"
              placeholder="Ej. Sede Norte"
              {...register("name")}
              className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            {errors.name && (
              <p className="text-red-600 text-xs font-semibold mt-1">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="new-location-code"
              className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1"
            >
              <Hash className="w-3.5 h-3.5 text-slate-400" />
              Centro de costos *
            </label>
            <input
              id="new-location-code"
              type="text"
              placeholder="Ej. 081"
              {...register("costCenterCode")}
              className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            {errors.costCenterCode && (
              <p className="text-red-600 text-xs font-semibold mt-1">
                {errors.costCenterCode.message}
              </p>
            )}
          </div>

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
              <PlusCircle className="w-3.5 h-3.5" />
              <span>{isSubmitting ? "Guardando..." : "Crear Sede"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
