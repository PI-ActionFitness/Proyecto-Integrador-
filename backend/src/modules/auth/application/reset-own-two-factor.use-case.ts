import { Injectable } from '@nestjs/common';
import type { Actor } from '../../../common/application/actor.js';
import { PasswordHasher } from '../../../common/application/password-hasher.js';
import { AuthAuditLog } from '../domain/auth-audit-log.js';
import {
  InvalidSessionError,
  InvalidStepUpError,
  TooManyAttemptsError,
} from '../domain/auth-errors.js';
import { AuthUserRepository } from '../domain/auth-user.repository.js';
import { LoginAttemptsRepository } from '../domain/login-attempts.repository.js';
import { TotpChecker } from './totp-checker.service.js';

/** Autoreset: revoca todas las sesiones; el próximo login entra por enrolamiento (criterio 20). */
@Injectable()
export class ResetOwnTwoFactorUseCase {
  constructor(
    private readonly users: AuthUserRepository,
    private readonly attempts: LoginAttemptsRepository,
    private readonly hasher: PasswordHasher,
    private readonly checker: TotpChecker,
    private readonly audit: AuthAuditLog,
  ) {}

  async execute(
    actor: Actor,
    input: { password: string; totpCode: string },
    ip: string,
  ): Promise<void> {
    const now = new Date();
    const user = await this.users.findLoginCandidateById(actor.userId);
    if (!user) throw new InvalidSessionError();
    const keys = { ip, email: user.email };
    const blocked = await this.attempts.blockedForSeconds(keys, now);
    if (blocked > 0) throw new TooManyAttemptsError(blocked);

    const passwordOk = await this.hasher.compare(input.password, user.passwordHash);
    if (!passwordOk || !(await this.checker.check(user, input.totpCode))) {
      await this.attempts.recordFailure(keys, now);
      throw new InvalidStepUpError();
    }

    await this.users.resetTwoFactor(user.id);
    await this.audit.record({
      action: 'AUTH_2FA_RESET',
      userId: user.id,
      companyId: user.companyId,
      ipAddress: ip,
    });
  }
}
