"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { KeyRound, Loader2 } from "lucide-react";
import { NomiflexMark } from "@/components/shell";
import { CURRENT_TENANT } from "@/lib/tenant";
import { PASSWORD_MIN_LENGTH } from "@/lib/validations";

const INPUT =
  "w-full rounded-lg border border-line-strong bg-surface px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30";

// Cambio de contraseña obligatorio tras un reinicio (E1.3); proxy.ts redirige aquí.
export default function ChangePasswordPage() {
  const router = useRouter();
  const { data: session, update } = useSession({ required: true });
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const mustChange = Boolean(session?.user?.mustChangePassword);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (next.length < PASSWORD_MIN_LENGTH) {
      setError(`La nueva contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`);
      return;
    }
    if (next !== confirm) {
      setError("La confirmación no coincide con la nueva contraseña.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "No se pudo cambiar la contraseña.");
      await update(); // Revalida la sesión: el bloqueo desaparece sin esperar 5 minutos
      router.replace(session?.user?.role === "ADMIN" ? "/admin" : "/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cambiar la contraseña.");
      setSaving(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas p-4">
      <div className="w-full max-w-md space-y-6 rounded-xl border border-line bg-surface p-6 shadow-sm">
        <div className="space-y-3">
          <NomiflexMark size={28} />
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-ink">
              <KeyRound className="h-5 w-5 text-accent" aria-hidden="true" />
              Cambia tu contraseña
            </h1>
            <p className="mt-1 text-sm text-ink-2">
              {mustChange
                ? `Tu contraseña de ${CURRENT_TENANT.name} fue restablecida a tu número de cédula. Crea una nueva para continuar.`
                : "Crea una nueva contraseña para tu cuenta."}
            </p>
          </div>
        </div>

        <form onSubmit={submit} className="space-y-4" noValidate>
          {error && (
            <p role="alert" className="rounded-lg border border-alert/30 bg-alert-soft p-3 text-sm text-alert">
              {error}
            </p>
          )}
          <label className="block space-y-1">
            <span className="text-sm font-medium text-ink-2">
              {mustChange ? "Contraseña temporal (tu cédula)" : "Contraseña actual"}
            </span>
            <input type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} className={INPUT} />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-medium text-ink-2">Nueva contraseña</span>
            <input type="password" autoComplete="new-password" required minLength={PASSWORD_MIN_LENGTH} value={next} onChange={(e) => setNext(e.target.value)} className={INPUT} />
            <span className="block text-xs text-ink-3">Mínimo {PASSWORD_MIN_LENGTH} caracteres, distinta de la actual.</span>
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-medium text-ink-2">Confirmar nueva contraseña</span>
            <input type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} className={INPUT} />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Guardar y continuar
          </button>
        </form>

        <button
          type="button"
          onClick={() => void signOut({ callbackUrl: "/login" })}
          className="w-full text-center text-sm text-ink-2 underline-offset-2 hover:underline"
        >
          Cerrar sesión
        </button>
      </div>
    </main>
  );
}
