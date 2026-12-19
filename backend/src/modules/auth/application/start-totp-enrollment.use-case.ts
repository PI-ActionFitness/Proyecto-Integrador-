import { Injectable } from '@nestjs/common';
import {
  InvalidMfaStepError,
  TooManyAttemptsError,
  TwoFactorAlreadyEnabledError,
} from '../domain/auth-errors.js';
import { AuthUserRepository } from '../domain/auth-user.repository.js';
import { LoginAttemptsRepository } from '../domain/login-attempts.repository.js';
import { canLogIn, requiresTwoFactor } from '../domain/login-policy.js';
import { AuthTokens } from './auth-tokens.js';
import { Totp } from './totp.js';
import { TotpSecretCipher } from './totp-secret-cipher.js';

export interface TotpSetup {
  otpauthUri: string;
  /** Clave en grupos de 4 para escribirla a mano. */
  manualEntryKey: string;
  accountName: string;
}

@Injectable()
export class StartTotpEnrollmentUseCase {
  constructor(
    private readonly tokens: AuthTokens,
    private readonly users: AuthUserRepository,
    private readonly attempts: LoginAttemptsRepository,
    private readonly totp: Totp,
    private readonly cipher: TotpSecretCipher,
  ) {}

  async execute(command: { enrollmentToken: string; ip: string }): Promise<TotpSetup> {
    const ipBlocked = await this.attempts.blockedForSeconds(
      { ip: command.ip, email: null },
      new Date(),
    );
    if (ipBlocked > 0) throw new TooManyAttemptsError(ipBlocked);

    const claims = await this.tokens.verifyMfa('mfa-enrollment', command.enrollmentToken);
    const user = claims ? await this.users.findLoginCandidateById(claims.sub) : null;
    if (
      !claims ||
      !user ||
      user.tokenVersion !== claims.tv ||
      !canLogIn(user) ||
      !requiresTwoFactor(user.role)
    ) {
      throw new InvalidMfaStepError();
    }
    if (user.totpEnabled) throw new TwoFactorAlreadyEnabledError();

    const secret = this.totp.generateSecret();
    // Sobrescribe un secreto pendiente anterior (el usuario pidió otro QR).
    await this.users.savePendingTotpSecret(user.id, this.cipher.encrypt(secret, user.id));
    return {
      otpauthUri: this.totp.keyUri(user.email, secret),
      manualEntryKey: secret.match(/.{1,4}/g)?.join(' ') ?? secret,
      accountName: user.email,
    };
  }
}
