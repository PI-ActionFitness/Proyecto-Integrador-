import { describe, expect, it } from 'vitest';
import { makeCandidate, makeFakes } from '../../../../test/helpers/auth-fakes.js';
import {
  InvalidMfaStepError,
  TwoFactorAlreadyEnabledError,
  TwoFactorSetupMissingError,
} from '../domain/auth-errors.js';
import { ConfirmTotpEnrollmentUseCase } from './confirm-totp-enrollment.use-case.js';
import { StartTotpEnrollmentUseCase } from './start-totp-enrollment.use-case.js';

const pending = makeCandidate({ totpEnabled: false, totpSecretEncrypted: 'enc(SECRET)' });

function setup(candidate = pending) {
  const f = makeFakes();
  f.tokens.verifyMfa.mockResolvedValue({ sub: 'u1', tv: 2 });
  f.users.findLoginCandidateById.mockResolvedValue(candidate);
  f.users.findActorState.mockResolvedValue({ ...candidate, totpEnabled: true, tokenVersion: 3 });
  const start = new StartTotpEnrollmentUseCase(
    f.as.tokens,
    f.as.users,
    f.as.attempts,
    f.as.totp,
    f.as.cipher,
  );
  const confirm = new ConfirmTotpEnrollmentUseCase(
    f.as.tokens,
    f.as.users,
    f.as.attempts,
    f.as.totp,
    f.as.cipher,
    f.as.opaque,
    f.sessions,
    f.as.audit,
  );
  return { f, start, confirm };
}

describe('StartTotpEnrollmentUseCase', () => {
  it('guarda el secreto cifrado y devuelve URI y clave manual agrupada', async () => {
    const { f, start } = setup(makeCandidate({ totpEnabled: false, totpSecretEncrypted: null }));
    const r = await start.execute({ enrollmentToken: 't.jwt', ip: '1.1.1.1' });
    expect(f.tokens.verifyMfa).toHaveBeenCalledWith('mfa-enrollment', 't.jwt');
    expect(f.users.savePendingTotpSecret).toHaveBeenCalledWith(
      'u1',
      'enc(SECRETSECRETSECRETSECRETSECRETSE)',
    );
    expect(r.manualEntryKey).toBe('SECR ETSE CRET SECR ETSE CRET SECR ETSE');
    expect(r.otpauthUri).toContain('otpauth://');
    expect(r.accountName).toBe('dueno@ejemplo.co');
  });

  it('2FA ya activo -> 409', async () => {
    const { start } = setup(makeCandidate({ totpEnabled: true }));
    await expect(start.execute({ enrollmentToken: 't', ip: 'i' })).rejects.toThrow(
      TwoFactorAlreadyEnabledError,
    );
  });

  it('token inválido, tv viejo o EMPLOYEE -> 401', async () => {
    const a = setup();
    a.f.tokens.verifyMfa.mockResolvedValue(null);
    await expect(a.start.execute({ enrollmentToken: 't', ip: 'i' })).rejects.toThrow(
      InvalidMfaStepError,
    );
    const b = setup();
    b.f.tokens.verifyMfa.mockResolvedValue({ sub: 'u1', tv: 1 });
    await expect(b.start.execute({ enrollmentToken: 't', ip: 'i' })).rejects.toThrow(
      InvalidMfaStepError,
    );
    const c = setup(makeCandidate({ role: 'EMPLOYEE', totpEnabled: false }));
    await expect(c.start.execute({ enrollmentToken: 't', ip: 'i' })).rejects.toThrow(
      InvalidMfaStepError,
    );
  });
});

describe('ConfirmTotpEnrollmentUseCase', () => {
  const cmd = { enrollmentToken: 't.jwt', totpCode: '123456', ip: '1.1.1.1', userAgent: 'ua' };

  it('código correcto: activa, 10 códigos hasheados, sesión emitida y audita', async () => {
    const { f, confirm } = setup();
    const r = await confirm.execute(cmd);
    expect(r.recoveryCodes).toHaveLength(10);
    expect(f.users.enableTotp).toHaveBeenCalledWith(
      'u1',
      100,
      expect.arrayContaining([expect.stringMatching(/^sha\(/)]),
    );
    const hashes = f.users.enableTotp.mock.calls[0]![2] as string[];
    expect(hashes).toHaveLength(10);
    expect(JSON.stringify(hashes)).not.toContain('AAAA-BBBB');
    expect(r.session.user.twoFactorEnabled).toBe(true);
    expect(f.refreshTokens.create).toHaveBeenCalledOnce();
    expect(f.attempts.clearAccount).toHaveBeenCalled();
    expect(f.audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'AUTH_2FA_ENABLED' }),
    );
  });

  it('código erróneo: 401, no activa y cuenta el fallo', async () => {
    const { f, confirm } = setup();
    f.totp.verify.mockResolvedValue(null);
    await expect(confirm.execute(cmd)).rejects.toThrow(InvalidMfaStepError);
    expect(f.users.enableTotp).not.toHaveBeenCalled();
    expect(f.attempts.recordFailure).toHaveBeenCalled();
  });

  it('sin setup previo -> 400', async () => {
    const { confirm } = setup(makeCandidate({ totpEnabled: false, totpSecretEncrypted: null }));
    await expect(confirm.execute(cmd)).rejects.toThrow(TwoFactorSetupMissingError);
  });

  it('2FA ya activo -> 409', async () => {
    const { confirm } = setup(makeCandidate({ totpEnabled: true }));
    await expect(confirm.execute(cmd)).rejects.toThrow(TwoFactorAlreadyEnabledError);
  });
});
