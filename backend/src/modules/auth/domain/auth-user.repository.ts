import type { ActorState, LoginCandidate } from './auth-user.js';

/** Puerto de usuarios para auth. Métodos sin companyId por diseño (B-13, AGENTS §6.3): correo único global, id del token. */
export abstract class AuthUserRepository {
  /** Correo ya normalizado; compara sin mayúsculas. Si hay 0 o >1 coincidencias devuelve null. */
  abstract findLoginCandidateByEmail(email: string): Promise<LoginCandidate | null>;
  abstract findLoginCandidateById(userId: string): Promise<LoginCandidate | null>;
  abstract findActorState(userId: string): Promise<ActorState | null>;
  /** Guarda el secreto pendiente (2FA aún inactivo). Lanza TwoFactorAlreadyEnabledError si ya está activo. */
  abstract savePendingTotpSecret(userId: string, encrypted: string): Promise<void>;
  /** Anti-replay: actualiza totpLastUsedStep solo si step es mayor. false = código ya usado. */
  abstract markTotpStepUsed(userId: string, step: number): Promise<boolean>;
  /**
   * Transacción: totpEnabledAt=now, totpLastUsedStep=step, tokenVersion++, reemplaza códigos.
   * Devuelve la tokenVersion nueva. Lanza TwoFactorAlreadyEnabledError si ya estaba activo.
   */
  abstract enableTotp(userId: string, step: number, recoveryCodeHashes: string[]): Promise<number>;
  abstract replaceRecoveryCodes(userId: string, hashes: string[]): Promise<void>;
  /** Marca usado (usedAt) si existe y no está usado. */
  abstract consumeRecoveryCode(userId: string, codeHash: string): Promise<boolean>;
  abstract countUnusedRecoveryCodes(userId: string): Promise<number>;
  /** Transacción: borra secreto y códigos, totpEnabledAt=null, tokenVersion++, revoca todos los refresh. */
  abstract resetTwoFactor(userId: string): Promise<void>;
  /** Transacción: tokenVersion++ y revoca todos los refresh. */
  abstract revokeAllSessions(userId: string): Promise<void>;
}
