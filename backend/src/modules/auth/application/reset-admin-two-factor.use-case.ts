import { Injectable } from '@nestjs/common';
import type { Actor } from '../../../common/application/actor.js';
import { AuthAuditLog } from '../domain/auth-audit-log.js';
import {
  AdminUserNotFoundError,
  InvalidSessionError,
  InvalidStepUpError,
  TooManyAttemptsError,
} from '../domain/auth-errors.js';
import { AuthUserRepository } from '../domain/auth-user.repository.js';
import { LoginAttemptsRepository } from '../domain/login-attempts.repository.js';
import { TotpChecker } from './totp-checker.service.js';

/** SUPER_ADMIN resetea el 2FA de un ADMIN (D-5), con step-up del TOTP propio (B-12). */
@Injectable()
export class ResetAdminTwoFactorUseCase {
  constructor(
    private readonly users: AuthUserRepository,
    private readonly attempts: LoginAttemptsRepository,
    private readonly checker: TotpChecker,
    private readonly audit: AuthAuditLog,
  ) {}

  async execute(
    actor: Actor,
    input: { targetUserId: string; totpCode: string },
    ip: string,
  ): Promise<void> {
    const now = new Date();
    const self = await this.users.findLoginCandidateById(actor.userId);
    if (!self) throw new InvalidSessionError();
    const keys = { ip, email: self.email };
    const blocked = await this.attempts.blockedForSeconds(keys, now);
    if (blocked > 0) throw new TooManyAttemptsError(blocked);

    if (!(await this.checker.check(self, input.totpCode))) {
      await this.attempts.recordFailure(keys, now);
      throw new InvalidStepUpError();
    }

    // Solo ADMIN: un EMPLOYEE, otro SUPER_ADMIN o un id inexistente responden igual (404).
    const target = await this.users.findActorState(input.targetUserId);
    if (!target || target.role !== 'ADMIN') throw new AdminUserNotFoundError();

    await this.users.resetTwoFactor(target.id);
    await this.audit.record({
      action: 'AUTH_2FA_RESET',
      userId: target.id,
      companyId: target.companyId,
      ipAddress: ip,
      actorUserId: actor.userId,
    });
  }
}
