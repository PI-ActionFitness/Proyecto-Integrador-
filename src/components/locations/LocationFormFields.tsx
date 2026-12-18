"use client";

import type { ReactNode } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { AlertCircle } from "lucide-react";

interface LocationFormFieldsProps {
  idPrefix: string;
  nameField: UseFormRegisterReturn;
  codeField: UseFormRegisterReturn;
  nameError?: string;
  codeError?: string;
}

const INPUT =
  "w-full rounded-lg border border-line-strong bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1 text-xs font-medium text-alert">
      {message}
    </p>
  );
}

export function LocationFormFields({
  idPrefix,
  nameField,
  codeField,
  nameError,
  codeError,
}: LocationFormFieldsProps) {
  const nameId = `${idPrefix}-name`;
  const codeId = `${idPrefix}-code`;
  return (
    <>
      <div>
        <label htmlFor={nameId} className="mb-1 block text-sm font-medium text-ink-2">
          Nombre de la sede
        </label>
        <input
          id={nameId}
          type="text"
          placeholder="Ej. Sede Norte"
          aria-invalid={Boolean(nameError)}
          aria-describedby={nameError ? `${nameId}-error` : undefined}
          {...nameField}
          className={INPUT}
        />
        <FieldError id={`${nameId}-error`} message={nameError} />
      </div>
      <div>
        <label htmlFor={codeId} className="mb-1 block text-sm font-medium text-ink-2">
          Centro de costos
        </label>
        <input
          id={codeId}
          type="text"
          inputMode="numeric"
          placeholder="Ej. 081"
          aria-invalid={Boolean(codeError)}
          aria-describedby={codeError ? `${codeId}-error` : undefined}
          {...codeField}
          className={`${INPUT} tabular-nums`}
        />
        <FieldError id={`${codeId}-error`} message={codeError} />
      </div>
    </>
  );
}

export function FormAlert({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="space-y-2 rounded-lg border border-alert/30 bg-alert-soft p-3 text-sm text-alert">
      <div className="flex items-start gap-2">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="min-w-0 space-y-2">{children}</div>
      </div>
    </div>
  );
}

export function FormActions({
  onCancel,
  submitLabel,
  submittingLabel,
  isSubmitting,
}: {
  onCancel: () => void;
  submitLabel: string;
  submittingLabel: string;
  isSubmitting: boolean;
}) {
  return (
    <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
      <button
        type="button"
        onClick={onCancel}
        className="min-h-10 rounded-lg border border-line px-4 text-sm font-medium text-ink-2 hover:bg-surface-2"
      >
        Cancelar
      </button>
      <button
        type="submit"
        disabled={isSubmitting}
        className="min-h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
      >
        {isSubmitting ? submittingLabel : submitLabel}
      </button>
    </div>
  );
}
