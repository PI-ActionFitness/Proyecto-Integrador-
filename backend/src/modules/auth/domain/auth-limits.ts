import type { Role } from '../../../common/domain/role.js';

// Tiempos como constantes de dominio (B-6), no variables de entorno.
export const ACCESS_TOKEN_TTL_S = 900; // D-7: 15 min
export const REFRESH_TTL_S = 7 * 86_400; // D-7
export const SUPER_ADMIN_REFRESH_TTL_S = 86_400; // D-7
export const MFA_CHALLENGE_TTL_S = 300; // D-2
export const ENROLLMENT_TTL_S = 600; // D-3

// D-6 + B-3: 5 fallos por cuenta y 20 por IP en 15 min => bloqueo de 15 min.
export const MAX_ACCOUNT_FAILURES = 5;
export const MAX_IP_FAILURES = 20;
export const FAILURE_WINDOW_S = 900;
export const LOCK_S = 900;

export const RECOVERY_CODE_COUNT = 10; // D-5

export function refreshTtlFor(role: Role): number {
  return role === 'SUPER_ADMIN' ? SUPER_ADMIN_REFRESH_TTL_S : REFRESH_TTL_S;
}
