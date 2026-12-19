import { Injectable } from '@nestjs/common';
import { AuthAuditLog } from '../domain/auth-audit-log.js';
import { InvalidMfaStepError, TooManyAttemptsError } from '../domain/auth-errors.js';
import { toActorState } from '../domain/auth-user.js';
import { AuthUserRepository } from '../domain/auth-user.repository.js';
import { LoginAttemptsRepository } from '../domain/login-attempts.repository.js';
import { canLogIn } from '../domain/login-policy.js';
import { normalizeRecoveryCode } from '../domain/recovery-code.js';
import { AuthTokens } from './auth-tokens.js';
import { OpaqueTokens } from './opaque-tokens.js';
import {
  type IssuedSession,
  type RequestContext,
  SessionIssuer,
} from './session-issuer.service.js';
import { TotpChecker } from './totp-checker.service.js';

export interface CompleteMfaLoginCommand extends RequestContext {
  challengeToken: string;
  totpCode?: string;
  recoveryCode?: string;
}

@Injectable()
export class CompleteMfaLoginUseCase {
  constructor(
    private readonly tokens: AuthTokens,
    private readonly users: AuthUserRepository,
    private readonly attempts: LoginAttemptsRepository,
    private readonly checker: TotpChecker,
    private readonly opaque: OpaqueTokens,
    private readonly sessions: SessionIssuer,
    private readonly audit: AuthAuditLog,
  ) {}

  async execute(command: CompleteMfaLoginCommand): Promise<IssuedSession> {
    const now = new Date();
    const ipBlocked = await this.attempts.blockedForSeconds({ ip: command.ip, email: null }, now);
    if (ipBlocked > 0) throw new TooManyAttemptsError(ipBlocked);

    const claims = await this.tokens.verifyMfa('mfa-challenge', command.challengeToken);
    const candidate = claims ? await this.users.findLoginCandidateById(claims.sub) : null;
    if (
      !claims ||
      !candidate ||
      candidate.tokenVersion !== claims.tv ||
      !canLogIn(candidate) ||
      !candidate.totpEnabled
    ) {
      await this.attempts.recordFailure({ ip: command.ip, email: null }, now);
      throw new InvalidMfaStepError();
    }

    const keys = { ip: command.ip, email: candidate.email };
    const blocked = await this.attempts.blockedForSeconds(keys, now);
    if (blocked > 0) throw new TooManyAttemptsError(blocked);

    let usedRecovery = false;
    let ok = false;
    if (command.totpCode !== undefined) {
      ok = await this.checker.check(candidate, command.totpCode);
    } else if (command.recoveryCode !== undefined) {
      ok = await this.users.consumeRecoveryCode(
        candidate.id,
        this.opaque.sha256(normalizeRecoveryCode(command.recoveryCode)),
      );
      usedRecovery = ok;
    }
    const base = {
      userId: candidate.id,
      companyId: candidate.companyId,
      ipAddress: command.ip,
    };
    if (!ok) {
      const locked = await this.attempts.recordFailure(keys, now);
      await this.audit.record({ action: 'AUTH_LOGIN_FAILED', ...base });
      if (locked) await this.audit.record({ action: 'AUTH_LOCKED', ...base });
      throw new InvalidMfaStepError();
    }

    await this.attempts.clearAccount(candidate.email, now);
    const session = await this.sessions.issue(toActorState(candidate), command);
    if (usedRecovery) await this.audit.record({ action: 'AUTH_RECOVERY_CODE_USED', ...base });
    await this.audit.record({ action: 'AUTH_LOGIN_SUCCESS', ...base });
    return session;
  }
}
