import type { Role } from '../../../common/domain/role.js';

export type UserStatusValue = 'PENDING' | 'ACTIVE' | 'INACTIVE';

/** Proyección para el login; nunca sale de application. */
export interface LoginCandidate {
  id: string;
  email: string;
  passwordHash: string;
  role: Role;
  status: UserStatusValue;
  companyId: string | null;
  companyActive: boolean | null;
  employeeId: string | null;
  employeeActive: boolean | null;
  tokenVersion: number;
  totpEnabled: boolean;
  totpSecretEncrypted: string | null;
  totpLastUsedStep: number | null;
}

export type ActorState = Omit<
  LoginCandidate,
  'passwordHash' | 'totpSecretEncrypted' | 'totpLastUsedStep'
>;

/** Quita del candidato lo que no debe circular (hash, secreto cifrado, último paso TOTP). */
export function toActorState(c: LoginCandidate): ActorState {
  return {
    id: c.id,
    email: c.email,
    role: c.role,
    status: c.status,
    companyId: c.companyId,
    companyActive: c.companyActive,
    employeeId: c.employeeId,
    employeeActive: c.employeeActive,
    tokenVersion: c.tokenVersion,
    totpEnabled: c.totpEnabled,
  };
}
