export type AuthAuditAction =
  | 'AUTH_LOGIN_SUCCESS'
  | 'AUTH_LOGIN_FAILED'
  | 'AUTH_LOCKED'
  | 'AUTH_2FA_ENABLED'
  | 'AUTH_2FA_RESET'
  | 'AUTH_RECOVERY_CODE_USED'
  | 'AUTH_RECOVERY_CODES_REGENERATED'
  | 'AUTH_REFRESH_REUSE'
  | 'AUTH_LOGOUT_ALL'
  | 'SUPER_ADMIN_BOOTSTRAP';

export interface AuthAuditEvent {
  action: AuthAuditAction;
  userId: string | null;
  companyId: string | null;
  ipAddress: string | null;
  /** Quien ejecutó la acción cuando no es el propio usuario (p. ej. SUPER_ADMIN reseteando un ADMIN). */
  actorUserId?: string;
}

/** Nunca guarda correo intentado, contraseña, código ni token. */
export abstract class AuthAuditLog {
  abstract record(event: AuthAuditEvent): Promise<void>;
}
