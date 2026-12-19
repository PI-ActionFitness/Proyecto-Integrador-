import { describe, expect, it } from 'vitest';
import {
  formatRecoveryCode,
  normalizeRecoveryCode,
  RECOVERY_CODE_INPUT_PATTERN,
} from './recovery-code.js';

describe('recovery-code', () => {
  it('normaliza minúsculas, espacios y guiones', () => {
    expect(normalizeRecoveryCode('k7qf-3mzd 7tra-pl2x')).toBe('K7QF3MZD7TRAPL2X');
  });
  it('formatea en grupos de 4', () => {
    expect(formatRecoveryCode('K7QF3MZD7TRAPL2X')).toBe('K7QF-3MZD-7TRA-PL2X');
  });
  it('el patrón admite el formato con y sin guiones y rechaza longitudes erróneas', () => {
    expect(RECOVERY_CODE_INPUT_PATTERN.test('K7QF-3MZD-7TRA-PL2X')).toBe(true);
    expect(RECOVERY_CODE_INPUT_PATTERN.test('k7qf3mzd7trapl2x')).toBe(true);
    expect(RECOVERY_CODE_INPUT_PATTERN.test('K7QF-3MZD-7TRA')).toBe(false);
    expect(RECOVERY_CODE_INPUT_PATTERN.test('K7QF-3MZD-7TRA-PL2XX')).toBe(false);
    expect(RECOVERY_CODE_INPUT_PATTERN.test('K7QF-3MZD-7TRA-PL21')).toBe(false); // 1 no es Base32
  });
});
