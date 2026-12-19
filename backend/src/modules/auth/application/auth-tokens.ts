import type { Role } from '../../../common/domain/role.js';

export interface AccessClaims {
  sub: string;
  role: Role;
  companyId: string | null;
  employeeId: string | null;
  tv: number;
}

export type MfaPurpose = 'mfa-challenge' | 'mfa-enrollment';

/** Puerto de firma y verificación de JWT. */
export abstract class AuthTokens {
  /** exp = ACCESS_TOKEN_TTL_S. */
  abstract signAccess(claims: AccessClaims): Promise<string>;
  /** null si firma, exp, aud o iss son inválidos. */
  abstract verifyAccess(token: string): Promise<AccessClaims | null>;
  abstract signMfa(purpose: MfaPurpose, sub: string, tv: number): Promise<string>;
  abstract verifyMfa(
    purpose: MfaPurpose,
    token: string,
  ): Promise<{ sub: string; tv: number } | null>;
}
