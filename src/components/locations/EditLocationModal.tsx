"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LocationUpdateSchema, type LocationUpdateFormData } from "@/lib/validations";
import { useToast } from "@/components/ToastProvider";
import { LocationDialog } from "./LocationDialog";
import { FormActions, FormAlert, LocationFormFields } from "./LocationFormFields";
import type { LocationMutationResponse, ManagedLocation } from "./location-types";

interface EditLocationModalProps {
  location: ManagedLocation | null;
  onClose: () => void;
  onUpdated: (updatedName: string) => void;
}

export function EditLocationModal({ location, onClose, onUpdated }: EditLocationModalProps) {
  const toast = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LocationUpdateFormData>({ resolver: zodResolver(LocationUpdateSchema) });

  // Precarga el formulario cada vez que se abre con otra sede.
  useEffect(() => {
    if (location) {
      reset({ name: location.name, costCenterCode: location.costCenterCode, isActive: location.isActive });
    }
  }, [location, reset]);

  const close = () => {
    setServerError(null);
    onClose();
  };

  const onSubmit = async (data: LocationUpdateFormData) => {
    if (!location) return;
    setServerError(null);
    try {
      const res = await fetch(`/api/locations/${location.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = (await res.json()) as LocationMutationResponse;
      if (!res.ok || !json.success) {
        throw new Error(json.error || "No se pudo actualizar la sede.");
      }
      const updatedName = json.data?.name ?? data.name ?? location.name;
      toast.success(`¡Sede "${updatedName}" actualizada correctamente!`);
      onUpdated(updatedName);
      close();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error al actualizar la sede.";
      setServerError(msg);
      toast.error(msg);
    }
  };

  return (
    <LocationDialog
      isOpen={location !== null}
      title="Editar sede"
      closeLabel="Cerrar edición de sede"
      onClose={close}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 p-5" noValidate>
        {serverError && (
          <FormAlert>
            <p>{serverError}</p>
          </FormAlert>
        )}
        <LocationFormFields
          idPrefix="edit-location"
          nameField={register("name")}
          codeField={register("costCenterCode")}
          nameError={errors.name?.message}
          codeError={errors.costCenterCode?.message}
        />
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg border border-line bg-surface-2 px-3">
          <span className="text-sm">
            <span className="block font-medium text-ink">Sede activa</span>
            <span className="block text-xs text-ink-3">Las sedes inactivas no aparecen al registrar turnos.</span>
          </span>
          <input type="checkbox" {...register("isActive")} className="h-4 w-4 accent-(--color-brand)" />
        </label>
        <FormActions
          onCancel={close}
          submitLabel="Guardar cambios"
          submittingLabel="Guardando…"
          isSubmitting={isSubmitting}
        />
      </form>
    </LocationDialog>
  );
}
