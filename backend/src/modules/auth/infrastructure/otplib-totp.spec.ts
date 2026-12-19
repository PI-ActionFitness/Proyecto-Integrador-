import { generate } from 'otplib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OtplibTotp } from './otplib-totp.js';

const totp = new OtplibTotp();
const NOW_MS = Date.UTC(2026, 11, 18, 12, 0, 0);
const stepOf = (epochS: number) => Math.floor(epochS / 30);

async function codeAt(secret: string, epochS: number): Promise<string> {
  return generate({ secret, epoch: epochS });
}

describe('OtplibTotp', () => {
  afterEach(() => vi.useRealTimers());

  it('secreto Base32 de 32 caracteres (20 bytes)', () => {
    expect(totp.generateSecret()).toMatch(/^[A-Z2-7]{32}$/);
  });

  it('URI con issuer Nomiflex, SHA1, 6 dígitos y 30 s', () => {
    const uri = totp.keyUri('dueno@ejemplo.co', 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP');
    expect(uri.startsWith('otpauth://totp/Nomiflex:dueno%40ejemplo.co?')).toBe(true);
    const params = new URL(uri).searchParams;
    expect(params.get('issuer')).toBe('Nomiflex');
    expect(params.get('secret')).toBe('JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP');
    expect(params.get('algorithm')?.toUpperCase()).toBe('SHA1');
    expect(params.get('digits')).toBe('6');
    expect(params.get('period')).toBe('30');
  });

  it('acepta el paso actual, -1 y +1; rechaza -2 y +2', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW_MS);
    const secret = totp.generateSecret();
    const now = NOW_MS / 1000;
    expect(await totp.verify(secret, await codeAt(secret, now), null)).toBe(stepOf(now));
    expect(await totp.verify(secret, await codeAt(secret, now - 30), null)).toBe(stepOf(now) - 1);
    expect(await totp.verify(secret, await codeAt(secret, now + 30), null)).toBe(stepOf(now) + 1);
    expect(await totp.verify(secret, await codeAt(secret, now - 60), null)).toBeNull();
    expect(await totp.verify(secret, await codeAt(secret, now + 60), null)).toBeNull();
  });

  it('anti-replay: afterStep igual al paso actual -> null', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW_MS);
    const secret = totp.generateSecret();
    const now = NOW_MS / 1000;
    const code = await codeAt(secret, now);
    const step = await totp.verify(secret, code, null);
    expect(step).not.toBeNull();
    expect(await totp.verify(secret, code, step)).toBeNull();
  });

  it('código con formato distinto de 6 dígitos -> null', async () => {
    const secret = totp.generateSecret();
    for (const bad of ['12345', '1234567', 'abcdef', '12 456', '']) {
      expect(await totp.verify(secret, bad, null)).toBeNull();
    }
  });
});
