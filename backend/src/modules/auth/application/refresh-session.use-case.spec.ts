import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeCandidate, makeFakes } from '../../../../test/helpers/auth-fakes.js';
import { InvalidSessionError } from '../domain/auth-errors.js';
import { toActorState } from '../domain/auth-user.js';
import { RefreshSessionUseCase } from './refresh-session.use-case.js';

const cmd = { refreshToken: 'old-token', ip: '1.1.1.1', userAgent: 'ua' };
const future = () => new Date(Date.now() + 3_600_000);

function setup(stored: Record<string, unknown> | null) {
  const f = makeFakes();
  f.refreshTokens.findByHash.mockResolvedValue(
    stored && {
      id: 'r1',
      userId: 'u1',
      familyId: 'fam',
      expiresAt: future(),
      rotatedAt: null,
      revokedAt: null,
      ...stored,
    },
  );
  f.users.findActorState.mockResolvedValue(toActorState(makeCandidate()));
  const useCase = new RefreshSessionUseCase(
    f.as.refreshTokens,
    f.as.users,
    f.as.opaque,
    f.sessions,
    f.as.audit,
  );
  return { f, useCase };
}

describe('RefreshSessionUseCase', () => {
  afterEach(() => vi.useRealTimers());

  it('rota: conserva familia y vencimiento, firma access nuevo', async () => {
    const expiresAt = future();
    const { f, useCase } = setup({ expiresAt });
    const s = await useCase.execute(cmd);
    expect(f.opaque.sha256).toHaveBeenCalledWith('old-token');
    expect(f.refreshTokens.rotate).toHaveBeenCalledWith('r1', {
      tokenHash: 'refresh-hash',
      ipAddress: '1.1.1.1',
      userAgent: 'ua',
    });
    expect(s.refreshExpiresAt).toBe(expiresAt);
    expect(s.refreshToken).toBe('refresh-token');
    expect(s.accessToken).toBe('access.jwt');
  });

  it('token rotado reusado: revoca todas las sesiones, audita y 401', async () => {
    const { f, useCase } = setup({ rotatedAt: new Date() });
    await expect(useCase.execute(cmd)).rejects.toThrow(InvalidSessionError);
    expect(f.users.revokeAllSessions).toHaveBeenCalledWith('u1');
    expect(f.audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'AUTH_REFRESH_REUSE', userId: 'u1' }),
    );
  });

  it('rotate false (carrera) se trata como reuso', async () => {
    const { f, useCase } = setup({});
    f.refreshTokens.rotate.mockResolvedValue(false);
    await expect(useCase.execute(cmd)).rejects.toThrow(InvalidSessionError);
    expect(f.users.revokeAllSessions).toHaveBeenCalledWith('u1');
  });

  it('desconocido, expirado o revocado -> 401 sin tocar otras sesiones', async () => {
    for (const stored of [
      null,
      { expiresAt: new Date(Date.now() - 1000) },
      { revokedAt: new Date() },
    ]) {
      const { f, useCase } = setup(stored);
      await expect(useCase.execute(cmd)).rejects.toThrow(InvalidSessionError);
      expect(f.users.revokeAllSessions).not.toHaveBeenCalled();
      expect(f.refreshTokens.rotate).not.toHaveBeenCalled();
    }
  });

  it('usuario desactivado: revoca la familia y 401', async () => {
    const { f, useCase } = setup({});
    f.users.findActorState.mockResolvedValue(toActorState(makeCandidate({ status: 'INACTIVE' })));
    await expect(useCase.execute(cmd)).rejects.toThrow(InvalidSessionError);
    expect(f.refreshTokens.revokeFamily).toHaveBeenCalledWith('fam');
    expect(f.refreshTokens.rotate).not.toHaveBeenCalled();
  });
});
