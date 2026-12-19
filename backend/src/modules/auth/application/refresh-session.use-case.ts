import { Injectable } from '@nestjs/common';
import { AuthAuditLog } from '../domain/auth-audit-log.js';
import { InvalidSessionError } from '../domain/auth-errors.js';
import { ACCESS_TOKEN_TTL_S } from '../domain/auth-limits.js';
import { AuthUserRepository } from '../domain/auth-user.repository.js';
import { canLogIn } from '../domain/login-policy.js';
import { RefreshTokenRepository } from '../domain/refresh-token.repository.js';
import { OpaqueTokens } from './opaque-tokens.js';
import {
  type IssuedSession,
  type RequestContext,
  SessionIssuer,
  toUserView,
} from './session-issuer.service.js';

export interface RefreshSessionCommand extends RequestContext {
  refreshToken: string;
}

@Injectable()
export class RefreshSessionUseCase {
  constructor(
    private readonly refreshTokens: RefreshTokenRepository,
    private readonly users: AuthUserRepository,
    private readonly opaque: OpaqueTokens,
    private readonly sessions: SessionIssuer,
    private readonly audit: AuthAuditLog,
  ) {}

  async execute(command: RefreshSessionCommand): Promise<IssuedSession> {
    const stored = await this.refreshTokens.findByHash(this.opaque.sha256(command.refreshToken));
    if (!stored) throw new InvalidSessionError();
    // Un token ya rotado que reaparece es robo o carrera: se cierran todas las sesiones (B-7).
    if (stored.rotatedAt) return this.reuse(stored.userId, command.ip);
    // Revocado (logout, reset) o vencido: rechazo simple; no afecta a las demás sesiones.
    if (stored.revokedAt || stored.expiresAt.getTime() <= Date.now()) {
      throw new InvalidSessionError();
    }

    const state = await this.users.findActorState(stored.userId);
    if (!state || !canLogIn(state)) {
      await this.refreshTokens.revokeFamily(stored.familyId);
      throw new InvalidSessionError();
    }

    const next = this.opaque.newRefreshToken();
    const rotated = await this.refreshTokens.rotate(stored.id, {
      tokenHash: next.hash,
      ipAddress: command.ip,
      userAgent: command.userAgent,
    });
    if (!rotated) return this.reuse(stored.userId, command.ip);

    return {
      accessToken: await this.sessions.signAccess(state),
      expiresIn: ACCESS_TOKEN_TTL_S,
      refreshToken: next.token,
      refreshExpiresAt: stored.expiresAt,
      user: toUserView(state),
    };
  }

  private async reuse(userId: string, ip: string): Promise<never> {
    const state = await this.users.findActorState(userId);
    await this.users.revokeAllSessions(userId);
    await this.audit.record({
      action: 'AUTH_REFRESH_REUSE',
      userId,
      companyId: state?.companyId ?? null,
      ipAddress: ip,
    });
    throw new InvalidSessionError();
  }
}
