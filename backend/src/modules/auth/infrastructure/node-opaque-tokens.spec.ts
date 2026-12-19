import { describe, expect, it } from 'vitest';
import { RECOVERY_CODE_INPUT_PATTERN } from '../domain/recovery-code.js';
import { NodeOpaqueTokens } from './node-opaque-tokens.js';

const tokens = new NodeOpaqueTokens();

describe('NodeOpaqueTokens', () => {
  it('refresh de 43 caracteres base64url con su SHA-256', () => {
    const { token, hash } = tokens.newRefreshToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(hash).toBe(tokens.sha256(token));
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(tokens.newRefreshToken().token).not.toBe(token);
  });

  it('10 códigos únicos con formato XXXX-XXXX-XXXX-XXXX', () => {
    const codes = tokens.newRecoveryCodes(10);
    expect(new Set(codes).size).toBe(10);
    for (const c of codes) {
      expect(c).toMatch(/^[A-Z2-7]{4}(-[A-Z2-7]{4}){3}$/);
      expect(RECOVERY_CODE_INPUT_PATTERN.test(c)).toBe(true);
    }
  });

  it('sha256 es determinista', () => {
    expect(tokens.sha256('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('familyId es un UUID', () => {
    expect(tokens.newFamilyId()).toMatch(/^[0-9a-f-]{36}$/);
  });
});
