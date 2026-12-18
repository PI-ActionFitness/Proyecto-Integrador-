import { describe, expect, it } from 'vitest';
import { InvalidNitError } from './company-errors.js';
import { Nit } from './nit.js';

describe('Nit', () => {
  it.each([
    ['800197268-4', '800197268', 4],
    ['890900608-9', '890900608', 9],
    ['860034313-7', '860034313', 7],
    ['899999068-1', '899999068', 1],
    ['900123456-8', '900123456', 8],
    ['901234567-7', '901234567', 7],
  ])('acepta %s', (raw, base, dv) => {
    const nit = Nit.parse(raw);
    expect(nit.base).toBe(base);
    expect(nit.verificationDigit).toBe(dv);
    expect(nit.toString()).toBe(raw);
  });

  it('normaliza puntos y espacios', () => {
    expect(Nit.parse('900.123.456-8').toString()).toBe('900123456-8');
    expect(Nit.parse(' 900 123 456 - 8 ').toString()).toBe('900123456-8');
  });

  it('cubre los residuos 0 y 1 del módulo 11 (DV 0 en ambos casos)', () => {
    const bases = { 0: undefined as string | undefined, 1: undefined as string | undefined };
    const weights = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71];
    for (let n = 100000; n < 400000 && (!bases[0] || !bases[1]); n++) {
      const s = String(n);
      const sum = [...s].reverse().reduce((a, d, i) => a + Number(d) * (weights[i] ?? 0), 0);
      const r = sum % 11;
      if (r === 0 || r === 1) bases[r] ??= s;
    }
    expect(bases[0]).toBeDefined();
    expect(bases[1]).toBeDefined();
    expect(Nit.computeVerificationDigit(bases[0]!)).toBe(0);
    expect(Nit.computeVerificationDigit(bases[1]!)).toBe(1);
  });

  it.each([
    '900123456-9', // DV incorrecto
    '9001234568', // sin guion
    '90012345A-8', // letras
    '12345-1', // base de 5 dígitos
    '12345678901-1', // base de 11 dígitos
    '',
    '-8',
  ])('rechaza %j', (raw) => {
    expect(() => Nit.parse(raw)).toThrow(InvalidNitError);
  });
});
