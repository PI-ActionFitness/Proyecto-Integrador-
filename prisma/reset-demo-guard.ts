export interface ResetGuardInput {
  databaseUrl?: string;
  nodeEnv?: string;
  vercelEnv?: string;
  confirmation?: string;
}

export type ResetGuardResult =
  { allowed: true; target: string } | { allowed: false; reason: string };

// Identifica la base como usuario@host/base, sin contraseña, para confirmarla a mano.
function describeTarget(databaseUrl: string): string | null {
  try {
    const url = new URL(databaseUrl);
    const database = url.pathname.replace(/^\//, "");
    if (!url.hostname || !database) return null;
    return `${decodeURIComponent(url.username)}@${url.hostname}/${database}`;
  } catch {
    return null;
  }
}

export function evaluateResetGuard(input: ResetGuardInput): ResetGuardResult {
  if (input.nodeEnv === "production" || input.vercelEnv === "production") {
    return {
      allowed: false,
      reason: "El reset de demo está bloqueado en producción.",
    };
  }

  if (!input.databaseUrl) {
    return { allowed: false, reason: "DATABASE_URL no está definida." };
  }

  const target = describeTarget(input.databaseUrl);
  if (!target) {
    return { allowed: false, reason: "DATABASE_URL no es una URL válida." };
  }

  if (input.confirmation !== target) {
    return {
      allowed: false,
      reason:
        `Este script BORRA turnos, periodos, empleados y usuarios de: ${target}\n` +
        `Para confirmar, ejecútalo con RESET_DEMO_CONFIRM="${target}"`,
    };
  }

  return { allowed: true, target };
}
