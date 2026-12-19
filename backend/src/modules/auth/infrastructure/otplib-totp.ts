import { Injectable } from '@nestjs/common';
import { generateSecret, generateURI, verify } from 'otplib';
import {
  Totp,
  TOTP_ALGORITHM,
  TOTP_DIGITS,
  TOTP_ISSUER,
  TOTP_PERIOD_S,
} from '../application/totp.js';

@Injectable()
export class OtplibTotp extends Totp {
  generateSecret(): string {
    return generateSecret({ length: 20 });
  }

  keyUri(accountEmail: string, secret: string): string {
    // otplib omite los parámetros por defecto; se añaden explícitos para cumplir el contrato.
    const uri = new URL(generateURI({ issuer: TOTP_ISSUER, label: accountEmail, secret }));
    uri.searchParams.set('algorithm', TOTP_ALGORITHM);
    uri.searchParams.set('digits', String(TOTP_DIGITS));
    uri.searchParams.set('period', String(TOTP_PERIOD_S));
    return uri.toString();
  }

  async verify(secret: string, code: string, afterStep: number | null): Promise<number | null> {
    if (!/^\d{6}$/.test(code)) return null;
    const result = await verify({
      secret,
      token: code,
      // ±1 paso (30 s) y rechazo de pasos ya usados (anti-replay).
      epochTolerance: TOTP_PERIOD_S,
      ...(afterStep !== null ? { afterTimeStep: afterStep } : {}),
    });
    return result.valid && 'timeStep' in result ? result.timeStep : null;
  }
}
