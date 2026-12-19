import { JwtService } from '@nestjs/jwt';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JwtAuthTokens } from './jwt-auth-tokens.js';

const ACCESS = 'access-secret-0123456789-abcdefghijklmnopqrstuv';
const MFA = 'mfa-secret-0123456789-abcdefghijklmnopqrstuvwxyz';
const tokens = new JwtAuthTokens(ACCESS, MFA);
const claims = {
  sub: 'u1',
  role: 'ADMIN' as const,
  companyId: 'c1',
  employeeId: null,
  tv: 3,
};

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');

describe('JwtAuthTokens', () => {
  afterEach(() => vi.useRealTimers());

  it('access válido ida y vuelta', async () => {
    const t = await tokens.signAccess(claims);
    expect(await tokens.verifyAccess(t)).toEqual(claims);
  });

  it('access con companyId null (SUPER_ADMIN)', async () => {
    const c = { ...claims, role: 'SUPER_ADMIN' as const, companyId: null };
    expect(await tokens.verifyAccess(await tokens.signAccess(c))).toEqual(c);
  });

  it('access expirado (15 min) -> null', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const t = await tokens.signAccess(claims);
    vi.setSystemTime(Date.now() + 901_000);
    expect(await tokens.verifyAccess(t)).toBeNull();
  });

  it('token firmado con el secreto MFA no pasa verifyAccess', async () => {
    const forged = await new JwtService({ secret: MFA }).signAsync(
      { role: 'ADMIN', companyId: 'c1', employeeId: null, tv: 3 },
      { subject: 'u1', issuer: 'nomiflex-api', audience: 'nomiflex-api', expiresIn: 60 },
    );
    expect(await tokens.verifyAccess(forged)).toBeNull();
  });

  it('un token MFA (aud y secreto distintos) no pasa verifyAccess', async () => {
    const t = await tokens.signMfa('mfa-challenge', 'u1', 0);
    expect(await tokens.verifyAccess(t)).toBeNull();
  });

  it('alg none -> null', async () => {
    const none = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({
      sub: 'u1',
      role: 'ADMIN',
      companyId: 'c1',
      employeeId: null,
      tv: 0,
      iss: 'nomiflex-api',
      aud: 'nomiflex-api',
      exp: Math.floor(Date.now() / 1000) + 600,
    })}.`;
    expect(await tokens.verifyAccess(none)).toBeNull();
  });

  it('claims con forma inválida -> null', async () => {
    const bad = await new JwtService({ secret: ACCESS }).signAsync(
      { role: 'HACKER', companyId: 'c1', employeeId: null, tv: 1 },
      { subject: 'u1', issuer: 'nomiflex-api', audience: 'nomiflex-api', expiresIn: 60 },
    );
    expect(await tokens.verifyAccess(bad)).toBeNull();
    expect(await tokens.verifyAccess('no-es-un-jwt')).toBeNull();
  });

  it('MFA ida y vuelta por propósito; propósito cruzado -> null', async () => {
    const challenge = await tokens.signMfa('mfa-challenge', 'u1', 4);
    expect(await tokens.verifyMfa('mfa-challenge', challenge)).toEqual({ sub: 'u1', tv: 4 });
    expect(await tokens.verifyMfa('mfa-enrollment', challenge)).toBeNull();
    const enrollment = await tokens.signMfa('mfa-enrollment', 'u1', 4);
    expect(await tokens.verifyMfa('mfa-challenge', enrollment)).toBeNull();
  });

  it('un access token no pasa verifyMfa', async () => {
    const access = await tokens.signAccess(claims);
    expect(await tokens.verifyMfa('mfa-challenge', access)).toBeNull();
  });

  it('challenge caduca a los 5 min y enrolamiento a los 10', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const challenge = await tokens.signMfa('mfa-challenge', 'u1', 0);
    const enrollment = await tokens.signMfa('mfa-enrollment', 'u1', 0);
    vi.setSystemTime(Date.now() + 301_000);
    expect(await tokens.verifyMfa('mfa-challenge', challenge)).toBeNull();
    expect(await tokens.verifyMfa('mfa-enrollment', enrollment)).not.toBeNull();
    vi.setSystemTime(Date.now() + 300_000);
    expect(await tokens.verifyMfa('mfa-enrollment', enrollment)).toBeNull();
  });
});
