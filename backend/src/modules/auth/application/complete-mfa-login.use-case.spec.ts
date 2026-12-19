import { describe, expect, it } from 'vitest';
import { makeCandidate, makeFakes } from '../../../../test/helpers/auth-fakes.js';
import { InvalidMfaStepError, TooManyAttemptsError } from '../domain/auth-errors.js';
import { CompleteMfaLoginUseCase } from './complete-mfa-login.use-case.js';

const base = { challengeToken: 'c.jwt', ip: '1.1.1.1', userAgent: 'ua' };

function setup(candidate = makeCandidate()) {
  const f = makeFakes();
  f.tokens.verifyMfa.mockResolvedValue({ sub: 'u1', tv: 2 });
  f.users.findLoginCandidateById.mockResolvedValue(candidate);
  const useCase = new CompleteMfaLoginUseCase(
    f.as.tokens,
    f.as.users,
    f.as.attempts,
    f.checker,
    f.as.opaque,
    f.sessions,
    f.as.audit,
  );
  return { f, useCase };
}

describe('CompleteMfaLoginUseCase', () => {
  it('TOTP válido: sesión, limpia contador y audita', async () => {
    const { f, useCase } = setup();
    const s = await useCase.execute({ ...base, totpCode: '123456' });
    expect(s.accessToken).toBe('access.jwt');
    expect(f.tokens.verifyMfa).toHaveBeenCalledWith('mfa-challenge', 'c.jwt');
    expect(f.users.markTotpStepUsed).toHaveBeenCalledWith('u1', 100);
    expect(f.attempts.clearAccount).toHaveBeenCalledWith('dueno@ejemplo.co', expect.any(Date));
  });

  it('replay (markTotpStepUsed false) -> 401 y cuenta como fallo de la cuenta', async () => {
    const { f, useCase } = setup();
    f.users.markTotpStepUsed.mockResolvedValue(false);
    await expect(useCase.execute({ ...base, totpCode: '123456' })).rejects.toThrow(
      InvalidMfaStepError,
    );
    expect(f.attempts.recordFailure).toHaveBeenCalledWith(
      { ip: '1.1.1.1', email: 'dueno@ejemplo.co' },
      expect.any(Date),
    );
    expect(f.refreshTokens.create).not.toHaveBeenCalled();
  });

  it('código TOTP incorrecto -> 401', async () => {
    const { f, useCase } = setup();
    f.totp.verify.mockResolvedValue(null);
    await expect(useCase.execute({ ...base, totpCode: '000000' })).rejects.toThrow(
      InvalidMfaStepError,
    );
  });

  it.each([
    ['challenge inválido o expirado', null, makeCandidate()],
    ['tv viejo', { sub: 'u1', tv: 1 }, makeCandidate()],
    ['usuario desactivado', { sub: 'u1', tv: 2 }, makeCandidate({ status: 'INACTIVE' })],
    ['2FA inactivo', { sub: 'u1', tv: 2 }, makeCandidate({ totpEnabled: false })],
    ['usuario inexistente', { sub: 'u1', tv: 2 }, null],
  ])('%s -> 401 y fallo por IP', async (_n, claims, candidate) => {
    const { f, useCase } = setup(candidate as ReturnType<typeof makeCandidate>);
    f.tokens.verifyMfa.mockResolvedValue(claims);
    f.users.findLoginCandidateById.mockResolvedValue(candidate);
    await expect(useCase.execute({ ...base, totpCode: '123456' })).rejects.toThrow(
      InvalidMfaStepError,
    );
    expect(f.attempts.recordFailure).toHaveBeenCalledWith(
      { ip: '1.1.1.1', email: null },
      expect.any(Date),
    );
  });

  it('código de recuperación válido: se consume por SHA-256 del normalizado y se audita', async () => {
    const { f, useCase } = setup();
    await useCase.execute({ ...base, recoveryCode: 'k7qf-3mzd-7tra-pl2x' });
    expect(f.users.consumeRecoveryCode).toHaveBeenCalledWith('u1', 'sha(K7QF3MZD7TRAPL2X)');
    const actions = f.audit.record.mock.calls.map((c) => (c[0] as { action: string }).action);
    expect(actions).toContain('AUTH_RECOVERY_CODE_USED');
  });

  it('segundo uso del mismo código de recuperación -> 401', async () => {
    const { f, useCase } = setup();
    f.users.consumeRecoveryCode.mockResolvedValue(false);
    await expect(useCase.execute({ ...base, recoveryCode: 'K7QF-3MZD-7TRA-PL2X' })).rejects.toThrow(
      InvalidMfaStepError,
    );
  });

  it('IP o cuenta bloqueada -> 429', async () => {
    const { f, useCase } = setup();
    f.attempts.blockedForSeconds.mockResolvedValue(600);
    await expect(useCase.execute({ ...base, totpCode: '123456' })).rejects.toThrow(
      TooManyAttemptsError,
    );
    expect(f.users.findLoginCandidateById).not.toHaveBeenCalled();
  });
});
