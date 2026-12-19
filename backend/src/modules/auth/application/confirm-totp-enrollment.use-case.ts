import { Injectable } from '@nestjs/common';
import { AuthAuditLog } from '../domain/auth-audit-log.js';
import {
  InvalidMfaStepError,
  InvalidSessionError,
  TooManyAttemptsError,
  TwoFactorAlreadyEnabledError,
  TwoFactorSetupMissingError,
} from '../domain/auth-errors.js';
import { RECOVERY_CODE_COUNT } from '../domain/auth-limits.js';
import { AuthUserRepository } from '../domain/auth-user.repository.js';
import { LoginAttemptsRepository } from '../domain/login-attempts.repository.js';
import { canLogIn, requiresTwoFactor } from '../domain/login-policy.js';
import { normalizeRecoveryCode } from '../domain/recovery-code.js';
import { AuthTokens } from './auth-tokens.js';
import { OpaqueTokens } from './opaque-tokens.js';
import {
  type IssuedSession,
  type RequestContext,
  SessionIssuer,
} from './session-issuer.service.js';
import { Totp } from './totp.js';
import { TotpSecretCipher } from './totp-secret-cipher.js';

export interface ConfirmTotpEnrollmentCommand extends RequestContext {
  enrollmentToken: string;
  totpCode: string;
}

@Injectable()
export class ConfirmTotpEnrollmentUseCase {
  constructor(
    private readonly tokens: AuthTokens,
    private readonly users: AuthUserRepository,
    private readonly attempts: LoginAttemptsRepository,
    private readonly totp: Totp,
    private readonly cipher: TotpSecretCipher,
    private readonly opaque: OpaqueTokens,
    private readonly sessions: SessionIssuer,
    private readonly audit: AuthAuditLog,
  ) {}

  /** Los códigos de recuperación en claro solo existen en este resultado (criterio 15). */
  async execute(
    command: ConfirmTotpEnrollmentCommand,
  ): Promise<{ session: IssuedSession; recoveryCodes: string[] }> {
    const now = new Date();
    const ipBlocked = await this.attempts.blockedForSeconds({ ip: command.ip, email: null }, now);
    if (ipBlocked > 0) throw new TooManyAttemptsError(ipBlocked);

    const claims = await this.tokens.verifyMfa('mfa-enrollment', command.enrollmentToken);
    const user = claims ? await this.users.findLoginCandidateById(claims.sub) : null;
    if (
      !claims ||
      !user ||
      user.tokenVersion !== claims.tv ||
      !canLogIn(user) ||
      !requiresTwoFactor(user.role)
    ) {
      throw new InvalidMfaStepError();
    }
    if (user.totpEnabled) throw new TwoFactorAlreadyEnabledError();

    const keys = { ip: command.ip, email: user.email };
    const blocked = await this.attempts.blockedForSeconds(keys, now);
    if (blocked > 0) throw new TooManyAttemptsError(blocked);
    if (!user.totpSecretEncrypted) throw new TwoFactorSetupMissingError();

    const secret = this.cipher.decrypt(user.totpSecretEncrypted, user.id);
    const step = await this.totp.verify(secret, command.totpCode, null);
    const base = { userId: user.id, companyId: user.companyId, ipAddress: command.ip };
    if (step === null) {
      const locked = await this.attempts.recordFailure(keys, now);
      await this.audit.record({ action: 'AUTH_LOGIN_FAILED', ...base });
      if (locked) await this.audit.record({ action: 'AUTH_LOCKED', ...base });
      throw new InvalidMfaStepError();
    }

    const recoveryCodes = this.opaque.newRecoveryCodes(RECOVERY_CODE_COUNT);
    const hashes = recoveryCodes.map((c) => this.opaque.sha256(normalizeRecoveryCode(c)));
    await this.users.enableTotp(user.id, step, hashes);

    const state = await this.users.findActorState(user.id);
    if (!state) throw new InvalidSessionError();
    await this.attempts.clearAccount(user.email, now);
    const session = await this.sessions.issue(state, command);
    await this.audit.record({ action: 'AUTH_2FA_ENABLED', ...base });
    return { session, recoveryCodes };
  }
}
