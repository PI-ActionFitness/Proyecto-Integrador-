import { ConfigService } from '@nestjs/config';
import { describe, expect, it } from 'vitest';
import { AesGcmTotpSecretCipher } from './aes-gcm-totp-secret-cipher.js';

const make = (version = 1, fill = 5) =>
  new AesGcmTotpSecretCipher({
    getOrThrow: (k: string) =>
      k === 'TOTP_ENCRYPTION_KEY' ? Buffer.alloc(32, fill).toString('base64') : version,
  } as unknown as ConfigService);

describe('AesGcmTotpSecretCipher', () => {
  const cipher = make();
  const secret = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';

  it('ida y vuelta con prefijo de versión y sin el secreto en claro', () => {
    const payload = cipher.encrypt(secret, 'user-1');
    expect(payload.startsWith('v1.')).toBe(true);
    expect(payload).not.toContain(secret);
    expect(cipher.decrypt(payload, 'user-1')).toBe(secret);
  });
  it('IV distinto en cada cifrado', () => {
    expect(cipher.encrypt(secret, 'u')).not.toBe(cipher.encrypt(secret, 'u'));
  });
  it('etiqueta alterada -> error', () => {
    const [v, iv, tag, ct] = cipher.encrypt(secret, 'u').split('.');
    const bad = Buffer.from(tag!, 'base64url');
    bad[0] = (bad[0] ?? 0) ^ 0xff;
    expect(() => cipher.decrypt([v, iv, bad.toString('base64url'), ct].join('.'), 'u')).toThrow();
  });
  it('AAD de otro usuario -> error', () => {
    const payload = cipher.encrypt(secret, 'user-1');
    expect(() => cipher.decrypt(payload, 'user-2')).toThrow();
  });
  it('clave distinta -> error', () => {
    const payload = cipher.encrypt(secret, 'u');
    expect(() => make(1, 6).decrypt(payload, 'u')).toThrow();
  });
  it('versión distinta o formato inválido -> error', () => {
    const payload = cipher.encrypt(secret, 'u');
    expect(() => make(2).decrypt(payload, 'u')).toThrow(/versión/);
    expect(() => cipher.decrypt('basura', 'u')).toThrow();
  });
});
