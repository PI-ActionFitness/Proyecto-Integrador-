import { describe, expect, it } from 'vitest';
import { isStrongPassword } from './password-policy.js';

describe('isStrongPassword', () => {
  it('acepta una contraseña válida', () => {
    expect(isStrongPassword('Clave-Segura1')).toBe(true);
    expect(isStrongPassword('Abcdefgh1j')).toBe(true);
  });
  it('rechaza menos de 10 y más de 64 caracteres', () => {
    expect(isStrongPassword('Abcdefgh1')).toBe(false);
    expect(isStrongPassword('Aa1' + 'x'.repeat(62))).toBe(false);
    expect(isStrongPassword('Aa1' + 'x'.repeat(61))).toBe(true);
  });
  it('exige mayúscula, minúscula y número', () => {
    expect(isStrongPassword('abcdefghij1')).toBe(false);
    expect(isStrongPassword('ABCDEFGHIJ1')).toBe(false);
    expect(isStrongPassword('Abcdefghijk')).toBe(false);
  });
  it('rechaza más de 72 bytes UTF-8', () => {
    expect(isStrongPassword('Aa1' + 'ñ'.repeat(40))).toBe(false);
  });
});
