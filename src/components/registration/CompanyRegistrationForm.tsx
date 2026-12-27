"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type FieldError, type UseFormRegisterReturn } from "react-hook-form";
import {
  companyRegistrationSchema,
  registerCompany,
  type CompanyRegistrationValues,
} from "@/lib/company-registration";

interface FieldProps {
  label: string;
  registration: UseFormRegisterReturn;
  error?: FieldError;
  hint?: string;
  type?: "text" | "email" | "password" | "tel";
  autoComplete?: string;
  className?: string;
}

function Field({ label, registration, error, hint, type = "text", autoComplete = "off", className = "" }: FieldProps) {
  const id = useId();
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="block font-semibold">{label}</label>
      <input
        {...registration}
        id={id}
        type={type}
        autoComplete={autoComplete}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className="mt-1.5 h-12 w-full rounded-lg border bg-surface px-3.5 text-base"
      />
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-sm text-ink-2">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1.5 text-sm font-semibold text-alert">{error.message}</p>}
    </div>
  );
}

function RegistrationDone({ companyName }: { companyName: string }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);
  return (
    <div className="border-t-4 border-live bg-surface-2 p-6 sm:p-10">
      <h2 ref={headingRef} tabIndex={-1} className="text-3xl font-bold outline-none">
        Tu gimnasio quedó registrado
      </h2>
      <p className="mt-4 text-lg">{companyName} ya tiene su administrador y su primera sede.</p>
      <p className="mt-3 text-lg text-ink-2">
        Todavía no puedes iniciar sesión: estamos habilitando el acceso para gimnasios nuevos.
      </p>
    </div>
  );
}

const LEGEND_CLASS = "mb-5 text-xl font-bold";

function RegistrationFields({ apiUrl }: { apiUrl: string }) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [registeredName, setRegisteredName] = useState<string | null>(null);
  // Bloquea el segundo envío antes de que React deshabilite el botón.
  const isSendingRef = useRef(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CompanyRegistrationValues>({
    resolver: zodResolver(companyRegistrationSchema),
    defaultValues: {
      companyName: "", nit: "", city: "", phone: "", email: "", password: "", locationName: "", costCenterCode: "",
    },
  });

  const send = async (values: CompanyRegistrationValues) => {
    setServerError(null);
    const result = await registerCompany(apiUrl, values);
    if (result.ok) setRegisteredName(result.companyName);
    else setServerError(result.message);
  };

  // El bloqueo va fuera de handleSubmit: un segundo envío pondría isSubmitting en false antes de tiempo.
  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSendingRef.current) return;
    isSendingRef.current = true;
    try {
      await handleSubmit(send)(event);
    } finally {
      isSendingRef.current = false;
    }
  };

  if (registeredName) return <RegistrationDone companyName={registeredName} />;

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-10">
      <p className="border-l-4 border-live pl-4 text-ink-2">
        Al terminar todavía no podrás iniciar sesión: el acceso para gimnasios nuevos se habilita después.
      </p>
      <fieldset>
        <legend className={LEGEND_CLASS}>Tu gimnasio</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Razón social" registration={register("companyName")} error={errors.companyName} autoComplete="organization" className="sm:col-span-2" />
          <Field label="NIT" registration={register("nit")} error={errors.nit} hint="Con dígito de verificación: 900123456-8" className="sm:col-span-2" />
          <Field label="Ciudad (opcional)" registration={register("city")} error={errors.city} autoComplete="address-level2" />
          <Field label="Teléfono (opcional)" type="tel" registration={register("phone")} error={errors.phone} autoComplete="tel" />
        </div>
      </fieldset>

      <fieldset className="border-t border-line pt-8">
        <legend className="sr-only">Administrador</legend>
        <p aria-hidden="true" className={LEGEND_CLASS}>Administrador</p>
        <div className="grid gap-5">
          <Field label="Correo del administrador" type="email" registration={register("email")} error={errors.email} autoComplete="email" />
          <Field label="Contraseña" type="password" registration={register("password")} error={errors.password} hint="Mínimo 10 caracteres, con mayúscula, minúscula y número" autoComplete="new-password" />
        </div>
      </fieldset>

      <fieldset className="border-t border-line pt-8">
        <legend className="sr-only">Primera sede</legend>
        <p aria-hidden="true" className={LEGEND_CLASS}>Primera sede</p>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Nombre de la sede" registration={register("locationName")} error={errors.locationName} />
          <Field label="Centro de costo" registration={register("costCenterCode")} error={errors.costCenterCode} hint="El código que usa tu contabilidad, por ejemplo 001" />
        </div>
      </fieldset>

      {serverError && (
        <p role="alert" className="rounded-lg bg-alert-soft p-4 font-semibold text-alert">{serverError}</p>
      )}
      <button
        type="submit"
        aria-disabled={isSubmitting}
        className="public-cta inline-flex min-h-13 w-full items-center justify-center rounded-lg px-7 text-base font-bold aria-disabled:cursor-wait aria-disabled:opacity-60 sm:w-auto"
      >
        {isSubmitting ? "Registrando…" : "Registrar mi gimnasio"}
      </button>
    </form>
  );
}

export function CompanyRegistrationForm({ apiUrl }: { apiUrl: string | undefined }) {
  if (!apiUrl) {
    return (
      <div className="border-t-4 border-live bg-surface-2 p-6 sm:p-10">
        <p className="text-2xl font-bold">El registro de gimnasios todavía no está disponible.</p>
        <p className="mt-3 text-lg text-ink-2">Estamos preparando el acceso para gimnasios nuevos. Vuelve pronto.</p>
      </div>
    );
  }
  return <RegistrationFields apiUrl={apiUrl} />;
}
