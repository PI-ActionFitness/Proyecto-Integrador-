"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LocationCreateSchema, type LocationCreateFormData } from "@/lib/validations";
import { useToast } from "@/components/ToastProvider";
import { LocationDialog } from "./LocationDialog";
import { FormActions, FormAlert, LocationFormFields } from "./LocationFormFields";
import type { LocationMutationResponse, ManagedLocation } from "./location-types";

interface NewLocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (createdName: string) => void;
  onEditExisting: (location: ManagedLocation) => void;
}

export function NewLocationModal({ isOpen, onClose, onCreated, onEditExisting }: NewLocationModalProps) {
  const toast = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  const [existing, setExisting] = useState<ManagedLocation | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LocationCreateFormData>({
    resolver: zodResolver(LocationCreateSchema),
    defaultValues: { name: "", costCenterCode: "" },
  });

  const close = () => {
    setServerError(null);
    setExisting(null);
    onClose();
  };

  const onSubmit = async (data: LocationCreateFormData) => {
    setServerError(null);
    setExisting(null);
    try {
      const res = await fetch("/api/locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = (await res.json()) as LocationMutationResponse;
      if (!res.ok || !json.success) {
        if (res.status === 409 && json.existing) setExisting(json.existing);
        throw new Error(json.error || "No se pudo crear la sede.");
      }
      const createdName = json.data?.name ?? data.name;
      toast.success(`¡Sede "${createdName}" creada exitosamente!`);
      reset();
      onCreated(createdName);
      close();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error al crear la sede.";
      setServerError(msg);
      toast.error(msg);
    }
  };

  return (
    <LocationDialog isOpen={isOpen} title="Nueva sede" closeLabel="Cerrar nueva sede" onClose={close}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 p-5" noValidate>
        {serverError && (
          <FormAlert>
            <p>{serverError}</p>
            {existing && (
              <button
                type="button"
                onClick={() => {
                  const target = existing;
                  close();
                  onEditExisting(target);
                }}
                className="min-h-9 rounded-lg border border-line-strong bg-surface px-3 text-sm font-medium text-ink hover:bg-surface-2"
              >
                Ir a editar la sede existente
              </button>
            )}
          </FormAlert>
        )}
        <LocationFormFields
          idPrefix="new-location"
          nameField={register("name")}
          codeField={register("costCenterCode")}
          nameError={errors.name?.message}
          codeError={errors.costCenterCode?.message}
        />
        <FormActions
          onCancel={close}
          submitLabel="Crear sede"
          submittingLabel="Guardando…"
          isSubmitting={isSubmitting}
        />
      </form>
    </LocationDialog>
  );
}
