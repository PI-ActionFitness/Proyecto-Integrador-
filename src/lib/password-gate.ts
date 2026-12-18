// Bloqueo mientras el usuario deba cambiar la contraseña temporal (E1.3). Lo aplica proxy.ts.

export const CHANGE_PASSWORD_PATH = "/cambiar-contrasena";

export type PasswordGateAction = "allow" | "redirect" | "forbid";

export function passwordGate(pathname: string, mustChangePassword: boolean): PasswordGateAction {
  if (!mustChangePassword) return "allow";
  if (pathname === CHANGE_PASSWORD_PATH || pathname.startsWith("/api/auth/")) return "allow";
  return pathname.startsWith("/api/") ? "forbid" : "redirect";
}
