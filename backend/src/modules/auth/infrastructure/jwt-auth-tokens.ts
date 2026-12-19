import { JwtService } from '@nestjs/jwt';
import {
  ACCESS_TOKEN_TTL_S,
  ENROLLMENT_TTL_S,
  MFA_CHALLENGE_TTL_S,
} from '../domain/auth-limits.js';
import { ROLES, type Role } from '../../../common/domain/role.js';
import { type AccessClaims, AuthTokens, type MfaPurpose } from '../application/auth-tokens.js';

const ISSUER = 'nomiflex-api';
const ACCESS_AUDIENCE = 'nomiflex-api';
const MFA_AUDIENCE = 'nomiflex-mfa';
const ALGORITHM = 'HS256';

const MFA_TTL: Record<MfaPurpose, number> = {
  'mfa-challenge': MFA_CHALLENGE_TTL_S,
  'mfa-enrollment': ENROLLMENT_TTL_S,
};

function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

/** Dos secretos distintos: un token MFA nunca pasa el guard de acceso aunque se confunda el `aud`. */
export class JwtAuthTokens extends AuthTokens {
  private readonly access: JwtService;
  private readonly mfa: JwtService;

  constructor(accessSecret: string, mfaSecret: string) {
    super();
    this.access = new JwtService({ secret: accessSecret });
    this.mfa = new JwtService({ secret: mfaSecret });
  }

  signAccess(claims: AccessClaims): Promise<string> {
    return this.access.signAsync(
      {
        role: claims.role,
        companyId: claims.companyId,
        employeeId: claims.employeeId,
        tv: claims.tv,
      },
      {
        subject: claims.sub,
        algorithm: ALGORITHM,
        issuer: ISSUER,
        audience: ACCESS_AUDIENCE,
        expiresIn: ACCESS_TOKEN_TTL_S,
      },
    );
  }

  async verifyAccess(token: string): Promise<AccessClaims | null> {
    try {
      const p = await this.access.verifyAsync<Record<string, unknown>>(token, {
        algorithms: [ALGORITHM],
        issuer: ISSUER,
        audience: ACCESS_AUDIENCE,
      });
      const { sub, role, companyId, employeeId, tv } = p;
      if (
        typeof sub !== 'string' ||
        !isRole(role) ||
        !(typeof companyId === 'string' || companyId === null) ||
        !(typeof employeeId === 'string' || employeeId === null) ||
        typeof tv !== 'number' ||
        !Number.isInteger(tv)
      ) {
        return null;
      }
      return { sub, role, companyId, employeeId, tv };
    } catch {
      return null;
    }
  }

  signMfa(purpose: MfaPurpose, sub: string, tv: number): Promise<string> {
    return this.mfa.signAsync(
      { purpose, tv },
      {
        subject: sub,
        algorithm: ALGORITHM,
        issuer: ISSUER,
        audience: MFA_AUDIENCE,
        expiresIn: MFA_TTL[purpose],
      },
    );
  }

  async verifyMfa(purpose: MfaPurpose, token: string): Promise<{ sub: string; tv: number } | null> {
    try {
      const p = await this.mfa.verifyAsync<Record<string, unknown>>(token, {
        algorithms: [ALGORITHM],
        issuer: ISSUER,
        audience: MFA_AUDIENCE,
      });
      if (
        p.purpose !== purpose ||
        typeof p.sub !== 'string' ||
        typeof p.tv !== 'number' ||
        !Number.isInteger(p.tv)
      ) {
        return null;
      }
      return { sub: p.sub, tv: p.tv };
    } catch {
      return null;
    }
  }
}
