import { describe, expect, it } from 'vitest';
import type { Actor } from '../../../common/application/actor.js';
import { makeCandidate, makeFakes } from '../../../../test/helpers/auth-fakes.js';
import { toActorState } from '../domain/auth-user.js';
import {
  AdminUserNotFoundError,
  InvalidSessionError,
  InvalidStepUpError,
  TooManyAttemptsError,
} from '../domain/auth-errors.js';
import { AuthenticateAccessTokenUseCase } from './authenticate-access-token.use-case.js';
import { GetCurrentUserUseCase } from './get-current-user.use-case.js';
import { LogoutAllUseCase } from './logout-all.use-case.js';
import { LogoutUseCase } from './logout.use-case.js';
import { RegenerateRecoveryCodesUseCase } from './regenerate-recovery-codes.use-case.js';
import { ResetAdminTwoFactorUseCase } from './reset-admin-two-factor.use-case.js';
import { ResetOwnTwoFactorUseCase } from './reset-own-two-factor.use-case.js';

const admin: Actor = { userId: 'u1', role: 'ADMIN', companyId: 'c1', employeeId: null };
const superAdmin: Actor = { userId: 's1', role: 'SUPER_ADMIN', companyId: null, employeeId: null };
const input = { password: 'Clave-Segura1', totpCode: '123456' };

function setup(self = makeCandidate()) {
  const f = makeFakes();
  f.users.findLoginCandidateById.mockResolvedValue(self);
  return f;
}

describe('RegenerateRecoveryCodesUseCase', () => {
  const make = (f: ReturnType<typeof setup>) =>
    new RegenerateRecoveryCodesUseCase(
      f.as.users,
      f.as.attempts,
      f.as.hasher,
      f.checker,
      f.as.opaque,
      f.as.audit,
    );

  it('step-up correcto: reemplaza 10 códigos hasheados y audita', async () => {
    const f = setup();
    const codes = await make(f).execute(admin, input, '1.1.1.1');
    expect(codes).toHaveLength(10);
    expect(f.users.replaceRecoveryCodes).toHaveBeenCalledWith('u1', expect.any(Array));
    expect(f.audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'AUTH_RECOVERY_CODES_REGENERATED' }),
    );
  });

  it('contraseña o TOTP erróneos -> 400 (InvalidStepUp) y recordFailure', async () => {
    const f = setup();
    await expect(make(f).execute(admin, { ...input, password: 'mala' }, '1.1.1.1')).rejects.toThrow(
      InvalidStepUpError,
    );
    f.totp.verify.mockResolvedValue(null);
    await expect(make(f).execute(admin, input, '1.1.1.1')).rejects.toThrow(InvalidStepUpError);
    expect(f.attempts.recordFailure).toHaveBeenCalledTimes(2);
    expect(f.users.replaceRecoveryCodes).not.toHaveBeenCalled();
  });

  it('cuenta bloqueada -> 429', async () => {
    const f = setup();
    f.attempts.blockedForSeconds.mockResolvedValue(100);
    await expect(make(f).execute(admin, input, 'i')).rejects.toThrow(TooManyAttemptsError);
  });
});

describe('ResetOwnTwoFactorUseCase', () => {
  const make = (f: ReturnType<typeof setup>) =>
    new ResetOwnTwoFactorUseCase(f.as.users, f.as.attempts, f.as.hasher, f.checker, f.as.audit);

  it('step-up correcto: resetTwoFactor y auditoría', async () => {
    const f = setup();
    await make(f).execute(admin, input, '1.1.1.1');
    expect(f.users.resetTwoFactor).toHaveBeenCalledWith('u1');
    expect(f.audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'AUTH_2FA_RESET', userId: 'u1' }),
    );
  });

  it('step-up incorrecto: no resetea', async () => {
    const f = setup();
    f.totp.verify.mockResolvedValue(null);
    await expect(make(f).execute(admin, input, 'i')).rejects.toThrow(InvalidStepUpError);
    expect(f.users.resetTwoFactor).not.toHaveBeenCalled();
  });
});

describe('ResetAdminTwoFactorUseCase', () => {
  const make = (f: ReturnType<typeof setup>) =>
    new ResetAdminTwoFactorUseCase(f.as.users, f.as.attempts, f.checker, f.as.audit);
  const run = (f: ReturnType<typeof setup>) =>
    make(f).execute(superAdmin, { targetUserId: 't1', totpCode: '123456' }, '1.1.1.1');
  const superSelf = makeCandidate({ id: 's1', role: 'SUPER_ADMIN', companyId: null });

  it('sobre un ADMIN: resetea y audita con actor y empresa del objetivo', async () => {
    const f = setup(superSelf);
    f.users.findActorState.mockResolvedValue(
      toActorState(makeCandidate({ id: 't1', companyId: 'c9' })),
    );
    await run(f);
    expect(f.users.resetTwoFactor).toHaveBeenCalledWith('t1');
    expect(f.audit.record).toHaveBeenCalledWith({
      action: 'AUTH_2FA_RESET',
      userId: 't1',
      companyId: 'c9',
      ipAddress: '1.1.1.1',
      actorUserId: 's1',
    });
  });

  it.each([
    ['EMPLOYEE', toActorState(makeCandidate({ id: 't1', role: 'EMPLOYEE' }))],
    ['SUPER_ADMIN', toActorState(makeCandidate({ id: 't1', role: 'SUPER_ADMIN' }))],
    ['inexistente', null],
  ])('objetivo %s -> 404', async (_n, target) => {
    const f = setup(superSelf);
    f.users.findActorState.mockResolvedValue(target);
    await expect(run(f)).rejects.toThrow(AdminUserNotFoundError);
    expect(f.users.resetTwoFactor).not.toHaveBeenCalled();
  });

  it('TOTP propio erróneo -> InvalidStepUp antes de tocar al objetivo', async () => {
    const f = setup(superSelf);
    f.totp.verify.mockResolvedValue(null);
    await expect(run(f)).rejects.toThrow(InvalidStepUpError);
    expect(f.users.findActorState).not.toHaveBeenCalled();
  });
});

describe('AuthenticateAccessTokenUseCase', () => {
  const claims = { sub: 'u1', role: 'ADMIN', companyId: 'c1', employeeId: null, tv: 2 };
  function build(state: ReturnType<typeof toActorState> | null, c: unknown = claims) {
    const f = makeFakes();
    f.tokens.verifyAccess.mockResolvedValue(c);
    f.users.findActorState.mockResolvedValue(state);
    return new AuthenticateAccessTokenUseCase(f.as.tokens, f.as.users);
  }

  it('token válido -> Actor con los datos de la BD', async () => {
    const actor = await build(toActorState(makeCandidate())).execute('t');
    expect(actor).toEqual({ userId: 'u1', role: 'ADMIN', companyId: 'c1', employeeId: null });
  });

  it.each([
    ['token inválido', toActorState(makeCandidate()), null],
    ['tv distinto', toActorState(makeCandidate({ tokenVersion: 3 })), claims],
    ['usuario INACTIVE', toActorState(makeCandidate({ status: 'INACTIVE' })), claims],
    ['empresa inactiva', toActorState(makeCandidate({ companyActive: false })), claims],
    ['usuario inexistente', null, claims],
  ])('%s -> 401', async (_n, state, c) => {
    await expect(build(state, c).execute('t')).rejects.toThrow(InvalidSessionError);
  });
});

describe('LogoutUseCase / LogoutAllUseCase / GetCurrentUserUseCase', () => {
  it('logout revoca la familia y es idempotente', async () => {
    const f = makeFakes();
    const useCase = new LogoutUseCase(f.as.refreshTokens, f.as.opaque);
    await useCase.execute(null);
    f.refreshTokens.findByHash.mockResolvedValue(null);
    await useCase.execute('x');
    expect(f.refreshTokens.revokeFamily).not.toHaveBeenCalled();
    f.refreshTokens.findByHash.mockResolvedValue({ id: 'r', userId: 'u1', familyId: 'fam' });
    await useCase.execute('x');
    expect(f.refreshTokens.revokeFamily).toHaveBeenCalledWith('fam');
  });

  it('logout-all revoca todas las sesiones y audita', async () => {
    const f = makeFakes();
    await new LogoutAllUseCase(f.as.users, f.as.audit).execute(admin, '1.1.1.1');
    expect(f.users.revokeAllSessions).toHaveBeenCalledWith('u1');
    expect(f.audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'AUTH_LOGOUT_ALL', companyId: 'c1' }),
    );
  });

  it('me devuelve la vista sin secretos y los códigos restantes', async () => {
    const f = makeFakes();
    f.users.findActorState.mockResolvedValue(toActorState(makeCandidate()));
    const me = await new GetCurrentUserUseCase(f.as.users).execute(admin);
    expect(me).toEqual({
      id: 'u1',
      email: 'dueno@ejemplo.co',
      role: 'ADMIN',
      companyId: 'c1',
      employeeId: null,
      twoFactorEnabled: true,
      recoveryCodesRemaining: 9,
    });
    f.users.findActorState.mockResolvedValue(null);
    await expect(new GetCurrentUserUseCase(f.as.users).execute(admin)).rejects.toThrow(
      InvalidSessionError,
    );
  });
});
