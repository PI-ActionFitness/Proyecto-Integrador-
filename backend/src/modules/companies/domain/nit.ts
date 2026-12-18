import { InvalidNitError } from './company-errors.js';

// Pesos DIAN (módulo 11) desde el dígito de la derecha.
const WEIGHTS = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71];

/** NIT colombiano `base-DV`. Admite persona natural (base de 6 a 10 dígitos). */
export class Nit {
  private constructor(
    readonly base: string,
    readonly verificationDigit: number,
  ) {}

  static computeVerificationDigit(base: string): number {
    let sum = 0;
    const digits = [...base].reverse();
    digits.forEach((d, i) => {
      sum += Number(d) * (WEIGHTS[i] ?? 0);
    });
    const r = sum % 11;
    return r > 1 ? 11 - r : r;
  }

  static parse(raw: string): Nit {
    const cleaned = raw.replace(/[\s.]/g, '');
    const match = /^([1-9][0-9]{5,9})-([0-9])$/.exec(cleaned);
    if (!match || match[1] === undefined || match[2] === undefined) throw new InvalidNitError();
    const base = match[1];
    const dv = Number(match[2]);
    if (Nit.computeVerificationDigit(base) !== dv) throw new InvalidNitError();
    return new Nit(base, dv);
  }

  toString(): string {
    return `${this.base}-${this.verificationDigit}`;
  }
}
