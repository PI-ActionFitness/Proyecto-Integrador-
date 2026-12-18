// Revalidación periódica de la sesión JWT contra la base (C2/E1.2). Sin Prisma: decisiones puras.

export const SESSION_MAX_AGE_SECONDS = 12 * 60 * 60; // Una jornada; antes eran 30 días
export const REVALIDATE_INTERVAL_MS = 5 * 60 * 1000; // Ventana máxima de acceso tras desactivar una cuenta

export type SessionRole = "ADMIN" | "EMPLOYEE";

export interface AccountSnapshot {
  role: string;
  status: string;
  employeeId: string | null;
  mustChangePassword?: boolean;
  employee: { isActive: boolean } | null;
}

export type AccountCheck =
  | { ok: true; role: SessionRole; employeeId: string | null; mustChangePassword: boolean }
  | { ok: false; reason: "NOT_FOUND" | "NOT_ACTIVE" | "EMPLOYEE_INACTIVE" | "UNKNOWN_ROLE" };

export function needsRevalidation(checkedAt: number | undefined, now: number): boolean {
  return checkedAt === undefined || now - checkedAt >= REVALIDATE_INTERVAL_MS;
}

export function checkAccount(account: AccountSnapshot | null): AccountCheck {
  if (!account) return { ok: false, reason: "NOT_FOUND" };
  if (account.status !== "ACTIVE") return { ok: false, reason: "NOT_ACTIVE" };
  if (account.employee && !account.employee.isActive) return { ok: false, reason: "EMPLOYEE_INACTIVE" };
  if (account.role !== "ADMIN" && account.role !== "EMPLOYEE") return { ok: false, reason: "UNKNOWN_ROLE" };
  return {
    ok: true,
    role: account.role,
    employeeId: account.employeeId,
    mustChangePassword: Boolean(account.mustChangePassword),
  };
}
