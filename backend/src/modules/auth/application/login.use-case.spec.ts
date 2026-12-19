import { describe, expect, it } from 'vitest';
import { makeCandidate, makeFakes } from '../../../../test/helpers/auth-fakes.js';
import { InvalidCredentialsError, TooManyAttemptsError } from '../domain/auth-errors.js';
import { LoginUseCase } from './login.use-case.js';

const cmd = {
  email: ' Dueno@Ejemplo.co ',
  password: 'Clave-Segura1',
  ip: '1.1.1.1',
  userAgent: 'ua',
};

function setup(candidate = makeCandidate()) {
  const f = makeFakes();
  f.users.findLoginCandidateByEmail.mockResolvedValue(candidate);
  const useCase = new LoginUseCase(
    f.as.users,
    f.as.attempts,
    f.as.hasher,
    f.as.tokens,
    f.sessions,
    f.as.audit,
  );
  return { f, useCase };
}

describe('LoginUseCase', () => {
  it('EMPLOYEE: sesión directa, limpia el contador de cuenta y audita', async () => {
    const { f, useCase } = setup(
      makeCandidate({
        role: 'EMPLOYEE',
        employeeId: 'e1',
        employeeActive: true,
        totpEnabled: false,
      }),
    );
    const r = await useCase.execute(cmd);
    expect(r.kind).toBe('SESSION');
    expect(f.users.findLoginCandidateByEmail).toHaveBeenCalledWith('dueno@ejemplo.co');
    expect(f.attempts.clearAccount).toHaveBeenCalled();
    expect(f.refreshTokens.create).toHaveBeenCalledOnce();
    expect(f.audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'AUTH_LOGIN_SUCCESS', userId: 'u1' }),
    );
  });

  it('admin con 2FA: desafío MFA y NO limpia el contador (B-4)', async () => {
    const { f, useCase } = setup();
    const r = await useCase.execute(cmd);
    expect(r).toEqual({ kind: 'MFA_REQUIRED', challengeToken: 'mfa-challenge.jwt' });
    expect(f.tokens.signMfa).toHaveBeenCalledWith('mfa-challenge', 'u1', 2);
    expect(f.attempts.clearAccount).not.toHaveBeenCalled();
    expect(f.refreshTokens.create).not.toHaveBeenCalled();
  });

  it('admin sin 2FA: token de enrolamiento', async () => {
    const { f, useCase } = setup(makeCandidate({ totpEnabled: false, totpSecretEncrypted: null }));
    const r = await useCase.execute(cmd);
    expect(r).toEqual({ kind: 'ENROLLMENT_REQUIRED', enrollmentToken: 'mfa-enrollment.jwt' });
    expect(f.attempts.clearAccount).not.toHaveBeenCalled();
  });

  it('usuario inexistente: compare con null, 401 y recordFailure', async () => {
    const { f, useCase } = setup();
    f.users.findLoginCandidateByEmail.mockResolvedValue(null);
    await expect(useCase.execute(cmd)).rejects.toThrow(InvalidCredentialsError);
    expect(f.hasher.compare).toHaveBeenCalledWith('Clave-Segura1', null);
    expect(f.attempts.recordFailure).toHaveBeenCalledWith(
      { ip: '1.1.1.1', email: 'dueno@ejemplo.co' },
      expect.any(Date),
    );
    expect(f.audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'AUTH_LOGIN_FAILED', userId: null }),
    );
  });

  it.each([
    ['clave errónea', makeCandidate({ passwordHash: 'hash(otra)' })],
    ['PENDING', makeCandidate({ status: 'PENDING' })],
    ['INACTIVE', makeCandidate({ status: 'INACTIVE' })],
    ['empresa inactiva', makeCandidate({ companyActive: false })],
    ['sin companyId', makeCandidate({ companyId: null, companyActive: null })],
    [
      'empleado inactivo',
      makeCandidate({ role: 'EMPLOYEE', employeeId: 'e', employeeActive: false }),
    ],
  ])('%s -> mismo 401 genérico', async (_n, candidate) => {
    const { f, useCase } = setup(candidate);
    const err = await useCase.execute(cmd).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(InvalidCredentialsError);
    expect((err as Error).message).toBe('Credenciales inválidas');
    expect(f.attempts.recordFailure).toHaveBeenCalled();
    expect(f.tokens.signMfa).not.toHaveBeenCalled();
  });

  it('bloqueado: 429 sin llamar a compare', async () => {
    const { f, useCase } = setup();
    f.attempts.blockedForSeconds.mockResolvedValue(840);
    const err = await useCase.execute(cmd).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(TooManyAttemptsError);
    expect((err as TooManyAttemptsError).retryAfterSeconds).toBe(840);
    expect(f.hasher.compare).not.toHaveBeenCalled();
  });

  it('el fallo que provoca el bloqueo audita AUTH_LOCKED', async () => {
    const { f, useCase } = setup(makeCandidate({ passwordHash: 'hash(otra)' }));
    f.attempts.recordFailure.mockResolvedValue(true);
    await expect(useCase.execute(cmd)).rejects.toThrow(InvalidCredentialsError);
    const actions = f.audit.record.mock.calls.map((c) => (c[0] as { action: string }).action);
    expect(actions).toEqual(['AUTH_LOGIN_FAILED', 'AUTH_LOCKED']);
  });
});
