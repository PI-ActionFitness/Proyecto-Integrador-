import { Injectable } from '@nestjs/common';
import type { Role } from '../../../common/domain/role.js';
import { ACCESS_TOKEN_TTL_S, refreshTtlFor } from '../domain/auth-limits.js';
import type { ActorState } from '../domain/auth-user.js';
import { RefreshTokenRepository } from '../domain/refresh-token.repository.js';
import { AuthTokens } from './auth-tokens.js';
import { OpaqueTokens } from './opaque-tokens.js';

export interface RequestContext {
  ip: string;
  userAgent: string | null;
}

export interface AuthUserView {
  id: string;
  email: string;
  role: Role;
  companyId: string | null;
  employeeId: string | null;
  twoFactorEnabled: boolean;
}

export interface IssuedSession {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  refreshExpiresAt: Date;
  user: AuthUserView;
}

export function toUserView(user: ActorState): AuthUserView {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    companyId: user.companyId,
    employeeId: user.employeeId,
    twoFactorEnabled: user.totpEnabled,
  };
}

/** Emite access + refresh (nueva familia de rotación). Lo usan login, login/2fa y verify-setup; refresh solo usa `signAccess`. */
@Injectable()
export class SessionIssuer {
  constructor(
    private readonly tokens: AuthTokens,
    private readonly opaque: OpaqueTokens,
    private readonly refreshTokens: RefreshTokenRepository,
  ) {}

  async issue(user: ActorState, ctx: RequestContext): Promise<IssuedSession> {
    const refresh = this.opaque.newRefreshToken();
    const refreshExpiresAt = new Date(Date.now() + refreshTtlFor(user.role) * 1000);
    await this.refreshTokens.create({
      userId: user.id,
      familyId: this.opaque.newFamilyId(),
      tokenHash: refresh.hash,
      expiresAt: refreshExpiresAt,
      ipAddress: ctx.ip,
      userAgent: ctx.userAgent,
    });
    return {
      accessToken: await this.signAccess(user),
      expiresIn: ACCESS_TOKEN_TTL_S,
      refreshToken: refresh.token,
      refreshExpiresAt,
      user: toUserView(user),
    };
  }

  signAccess(user: ActorState): Promise<string> {
    return this.tokens.signAccess({
      sub: user.id,
      role: user.role,
      companyId: user.companyId,
      employeeId: user.employeeId,
      tv: user.tokenVersion,
    });
  }
}
