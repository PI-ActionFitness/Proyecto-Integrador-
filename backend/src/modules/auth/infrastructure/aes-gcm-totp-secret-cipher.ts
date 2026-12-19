import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TotpSecretCipher } from '../application/totp-secret-cipher.js';

/** Formato `v<versión>.<iv>.<tag>.<ct>` en base64url. AAD = id del usuario (no se puede mover el secreto a otro usuario). */
@Injectable()
export class AesGcmTotpSecretCipher extends TotpSecretCipher {
  private readonly key: Buffer;
  private readonly version: number;

  constructor(config: ConfigService) {
    super();
    this.key = Buffer.from(config.getOrThrow<string>('TOTP_ENCRYPTION_KEY'), 'base64');
    this.version = config.getOrThrow<number>('TOTP_ENCRYPTION_KEY_VERSION');
  }

  encrypt(plain: string, userId: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    cipher.setAAD(Buffer.from(userId));
    const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return [
      `v${this.version}`,
      iv.toString('base64url'),
      tag.toString('base64url'),
      ct.toString('base64url'),
    ].join('.');
  }

  decrypt(payload: string, userId: string): string {
    const [version, iv, tag, ct, ...rest] = payload.split('.');
    if (!version || !iv || !tag || !ct || rest.length > 0 || version !== `v${this.version}`) {
      throw new Error('Secreto TOTP con formato o versión de clave no soportados');
    }
    const decipher = createDecipheriv('aes-256-gcm', this.key, Buffer.from(iv, 'base64url'));
    decipher.setAAD(Buffer.from(userId));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([
      decipher.update(Buffer.from(ct, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  }
}
