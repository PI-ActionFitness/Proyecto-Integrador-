import { vi } from 'vitest';
import type { AuthTokens } from '../../src/modules/auth/application/auth-tokens.js';
import type { OpaqueTokens } from '../../src/modules/auth/application/opaque-tokens.js';
import { SessionIssuer } from '../../src/modules/auth/application/session-issuer.service.js';
import type { Totp } from '../../src/modules/auth/application/totp.js';
import { TotpChecker } from '../../src/modules/auth/application/totp-checker.service.js';
import type { TotpSecretCipher } from '../../src/modules/auth/application/totp-secret-cipher.js';
import type { AuthAuditLog } from '../../src/modules/auth/domain/auth-audit-log.js';
import type { LoginCandidate } from '../../src/modules/auth/domain/auth-user.js';
import type { AuthUserRepository } from '../../src/modules/auth/domain/auth-user.repository.js';
import type { LoginAttemptsRepository } from '../../src/modules/auth/domain/login-attempts.repository.js';
import type { RefreshTokenRepository } from '../../src/modules/auth/domain/refresh-token.repository.js';
import type { PasswordHasher } from '../../src/common/application/password-hasher.js';

export function makeCandidate(over: Partial<LoginCandidate> = {}): LoginCandidate {
  return {
    id: 'u1',
    email: 'dueno@ejemplo.co',
    passwordHash: 'hash(Clave-Segura1)',
    role: 'ADMIN',
    status: 'ACTIVE',
    companyId: 'c1',
    companyActive: true,
    employeeId: null,
    employeeActive: null,
    tokenVersion: 2,
    totpEnabled: true,
    totpSecretEncrypted: 'enc(SECRET)',
    totpLastUsedStep: null,
    ...over,
  };
}

/** Dobles de los puertos de auth con comportamiento feliz por defecto. */
export function makeFakes() {
  const users = {
    findLoginCandidateByEmail: vi.fn(),
    findLoginCandidateById: vi.fn(),
    findActorState: vi.fn(),
    savePendingTotpSecret: vi.fn().mockResolvedValue(undefined),
    markTotpStepUsed: vi.fn().mockResolvedValue(true),
    enableTotp: vi.fn().mockResolvedValue(3),
    replaceRecoveryCodes: vi.fn().mockResolvedValue(undefined),
    consumeRecoveryCode: vi.fn().mockResolvedValue(true),
    countUnusedRecoveryCodes: vi.fn().mockResolvedValue(9),
    resetTwoFactor: vi.fn().mockResolvedValue(undefined),
    revokeAllSessions: vi.fn().mockResolvedValue(undefined),
  };
  const refreshTokens = {
    create: vi.fn().mockResolvedValue(undefined),
    findByHash: vi.fn(),
    rotate: vi.fn().mockResolvedValue(true),
    revokeFamily: vi.fn().mockResolvedValue(undefined),
  };
  const attempts = {
    blockedForSeconds: vi.fn().mockResolvedValue(0),
    recordFailure: vi.fn().mockResolvedValue(false),
    clearAccount: vi.fn().mockResolvedValue(undefined),
  };
  const audit = { record: vi.fn().mockResolvedValue(undefined) };
  const hasher = {
    hash: vi.fn(async (p: string) => `hash(${p})`),
    compare: vi.fn(async (p: string, h: string | null) => h !== null && h === `hash(${p})`),
  };
  const tokens = {
    signAccess: vi.fn().mockResolvedValue('access.jwt'),
    verifyAccess: vi.fn(),
    signMfa: vi.fn(async (purpose: string) => `${purpose}.jwt`),
    verifyMfa: vi.fn(),
  };
  const totp = {
    generateSecret: vi.fn().mockReturnValue('SECRETSECRETSECRETSECRETSECRETSE'),
    keyUri: vi.fn().mockReturnValue('otpauth://totp/Nomiflex:x'),
    verify: vi.fn().mockResolvedValue(100),
  };
  const cipher = {
    encrypt: vi.fn((plain: string) => `enc(${plain})`),
    decrypt: vi.fn((payload: string) => payload.replace(/^enc\((.*)\)$/, '$1')),
  };
  const opaque = {
    newRefreshToken: vi.fn().mockReturnValue({ token: 'refresh-token', hash: 'refresh-hash' }),
    newRecoveryCodes: vi.fn((n: number) =>
      Array.from({ length: n }, (_, i) => `AAAA-BBBB-CCCC-DD${String(i).padStart(2, '2')}`),
    ),
    sha256: vi.fn((v: string) => `sha(${v})`),
    newFamilyId: vi.fn().mockReturnValue('family-1'),
  };
  const sessions = new SessionIssuer(
    tokens as unknown as AuthTokens,
    opaque as unknown as OpaqueTokens,
    refreshTokens as unknown as RefreshTokenRepository,
  );
  const checker = new TotpChecker(
    totp as unknown as Totp,
    cipher as unknown as TotpSecretCipher,
    users as unknown as AuthUserRepository,
  );
  return {
    users,
    refreshTokens,
    attempts,
    audit,
    hasher,
    tokens,
    totp,
    cipher,
    opaque,
    sessions,
    checker,
    as: {
      users: users as unknown as AuthUserRepository,
      refreshTokens: refreshTokens as unknown as RefreshTokenRepository,
      attempts: attempts as unknown as LoginAttemptsRepository,
      audit: audit as unknown as AuthAuditLog,
      hasher: hasher as unknown as PasswordHasher,
      tokens: tokens as unknown as AuthTokens,
      totp: totp as unknown as Totp,
      cipher: cipher as unknown as TotpSecretCipher,
      opaque: opaque as unknown as OpaqueTokens,
    },
  };
}
