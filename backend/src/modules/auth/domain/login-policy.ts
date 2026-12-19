import type { Role } from '../../../common/domain/role.js';
import type { ActorState } from './auth-user.js';

/**
 * ¿Puede este usuario tener sesión hoy? Mismo criterio en login, refresh y guard.
 * Usuarios heredados sin companyId (no SUPER_ADMIN) no entran hasta el backfill (B-18).
 */
export function canLogIn(u: ActorState): boolean {
  if (u.status !== 'ACTIVE') return false;
  if (u.role === 'SUPER_ADMIN') {
    if (u.companyId !== null) return false;
  } else if (u.companyId === null || u.companyActive !== true) {
    return false;
  }
  if (u.employeeId !== null && u.employeeActive !== true) return false;
  return true;
}

/** 2FA obligatorio para SUPER_ADMIN y ADMIN (D-1); EMPLOYEE sin 2FA. */
export function requiresTwoFactor(role: Role): boolean {
  return role === 'SUPER_ADMIN' || role === 'ADMIN';
}
