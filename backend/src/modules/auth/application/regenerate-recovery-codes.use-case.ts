import { Injectable } from '@nestjs/common';
import type { Actor } from '../../../common/application/actor.js';
import { PasswordHasher } from '../../../common/application/password-hasher.js';
import { AuthAuditLog } from '../domain/auth-audit-log.js';
import {
  InvalidSessionError,
  InvalidStepUpError,
  TooManyAttemptsError,
} from '../domain/auth-errors.js';
import { RECOVERY_CODE_COUNT } from '../domain/auth-limits.js';
import { AuthUserRepository } from '../domain/auth-user.repository.js';
import { LoginAttemptsRepository } from '../domain/login-attempts.repository.js';
import { normalizeRecoveryCode } from '../domain/recovery-code.js';
import { OpaqueTokens } from './opaque-tokens.js';
import { TotpChecker } from './totp-checker.service.js';

@Injectable()
export class RegenerateRecoveryCodesUseCase {
  constructor(
    private readonly users: AuthUserRepository,
    private readonly attempts: LoginAttemptsRepository,
    private readonly hasher: PasswordHasher,
    private readonly checker: TotpChecker,
    private readonly opaque: OpaqueTokens,
    private readonly audit: AuthAuditLog,
  ) {}

  async execute(
    actor: Actor,
    input: { password: string; totpCode: string },
    ip: string,
  ): Promise<string[]> {
    const now = new Date();
    const user = await this.users.findLoginCandidateById(actor.userId);
    if (!user) throw new InvalidSessionError();
    const keys = { ip, email: user.email };
    const blocked = await this.attempts.blockedForSeconds(keys, now);
    if (blocked > 0) throw new TooManyAttemptsError(blocked);

    // Step-up: contraseña y TOTP actuales. Falla => 400 (no 401, B-21) y cuenta para el bloqueo.
    const passwordOk = await this.hasher.compare(input.password, user.passwordHash);
    if (!passwordOk || !(await this.checker.check(user, input.totpCode))) {
      await this.attempts.recordFailure(keys, now);
      throw new InvalidStepUpError();
    }

    const codes = this.opaque.newRecoveryCodes(RECOVERY_CODE_COUNT);
    await this.users.replaceRecoveryCodes(
      user.id,
      codes.map((c) => this.opaque.sha256(normalizeRecoveryCode(c))),
    );
    await this.audit.record({
      action: 'AUTH_RECOVERY_CODES_REGENERATED',
      userId: user.id,
      companyId: user.companyId,
      ipAddress: ip,
    });
    return codes;
  }
}
