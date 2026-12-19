import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '../../../common/application/password-hasher.js';
import { AuthAuditLog } from '../domain/auth-audit-log.js';
import { InvalidCredentialsError, TooManyAttemptsError } from '../domain/auth-errors.js';
import { toActorState } from '../domain/auth-user.js';
import { AuthUserRepository } from '../domain/auth-user.repository.js';
import { LoginAttemptsRepository } from '../domain/login-attempts.repository.js';
import { canLogIn, requiresTwoFactor } from '../domain/login-policy.js';
import { AuthTokens } from './auth-tokens.js';
import {
  type IssuedSession,
  type RequestContext,
  SessionIssuer,
} from './session-issuer.service.js';

export interface LoginCommand extends RequestContext {
  email: string;
  password: string;
}

export type LoginResult =
  | { kind: 'SESSION'; session: IssuedSession }
  | { kind: 'MFA_REQUIRED'; challengeToken: string }
  | { kind: 'ENROLLMENT_REQUIRED'; enrollmentToken: string };

@Injectable()
export class LoginUseCase {
  constructor(
    private readonly users: AuthUserRepository,
    private readonly attempts: LoginAttemptsRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: AuthTokens,
    private readonly sessions: SessionIssuer,
    private readonly audit: AuthAuditLog,
  ) {}

  async execute(command: LoginCommand): Promise<LoginResult> {
    const now = new Date();
    const email = command.email.trim().toLowerCase();
    const keys = { ip: command.ip, email };

    const blocked = await this.attempts.blockedForSeconds(keys, now);
    if (blocked > 0) throw new TooManyAttemptsError(blocked);

    const candidate = await this.users.findLoginCandidateByEmail(email);
    // compare SIEMPRE se ejecuta (hash ficticio si no existe): tiempos parejos (criterio 6).
    const passwordOk = await this.hasher.compare(command.password, candidate?.passwordHash ?? null);
    if (!candidate || !passwordOk || !canLogIn(candidate)) {
      const locked = await this.attempts.recordFailure(keys, now);
      const base = {
        userId: candidate?.id ?? null,
        companyId: candidate?.companyId ?? null,
        ipAddress: command.ip,
      };
      await this.audit.record({ action: 'AUTH_LOGIN_FAILED', ...base });
      if (locked) await this.audit.record({ action: 'AUTH_LOCKED', ...base });
      throw new InvalidCredentialsError();
    }

    if (!requiresTwoFactor(candidate.role)) {
      await this.attempts.clearAccount(email, now);
      const session = await this.sessions.issue(toActorState(candidate), command);
      await this.audit.record({
        action: 'AUTH_LOGIN_SUCCESS',
        userId: candidate.id,
        companyId: candidate.companyId,
        ipAddress: command.ip,
      });
      return { kind: 'SESSION', session };
    }
    // Con 2FA el contador de cuenta NO se limpia: conocer la contraseña no reinicia los intentos de TOTP (B-4).
    if (candidate.totpEnabled) {
      return {
        kind: 'MFA_REQUIRED',
        challengeToken: await this.tokens.signMfa(
          'mfa-challenge',
          candidate.id,
          candidate.tokenVersion,
        ),
      };
    }
    return {
      kind: 'ENROLLMENT_REQUIRED',
      enrollmentToken: await this.tokens.signMfa(
        'mfa-enrollment',
        candidate.id,
        candidate.tokenVersion,
      ),
    };
  }
}
