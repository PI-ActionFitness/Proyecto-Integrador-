import { Injectable } from '@nestjs/common';
import type { LoginCandidate } from '../domain/auth-user.js';
import { AuthUserRepository } from '../domain/auth-user.repository.js';
import { Totp } from './totp.js';
import { TotpSecretCipher } from './totp-secret-cipher.js';

/** Verifica un código TOTP del usuario con anti-replay (paso ya usado => false). */
@Injectable()
export class TotpChecker {
  constructor(
    private readonly totp: Totp,
    private readonly cipher: TotpSecretCipher,
    private readonly users: AuthUserRepository,
  ) {}

  async check(user: LoginCandidate, code: string): Promise<boolean> {
    if (!user.totpEnabled || !user.totpSecretEncrypted) return false;
    const secret = this.cipher.decrypt(user.totpSecretEncrypted, user.id);
    const step = await this.totp.verify(secret, code, user.totpLastUsedStep);
    if (step === null) return false;
    // Actualización condicional: de dos peticiones con el mismo código solo una gana.
    return this.users.markTotpStepUsed(user.id, step);
  }
}
