export const TOTP_ISSUER = 'Nomiflex';
export const TOTP_ALGORITHM = 'SHA1';
export const TOTP_DIGITS = 6;
export const TOTP_PERIOD_S = 30;

/** Puerto TOTP (RFC 6238, compatible con Google Authenticator). */
export abstract class Totp {
  /** Secreto aleatorio de 20 bytes en Base32. */
  abstract generateSecret(): string;
  abstract keyUri(accountEmail: string, secret: string): string;
  /** Devuelve el paso usado si el código es válido (±1 paso y posterior a `afterStep`) o null. */
  abstract verify(secret: string, code: string, afterStep: number | null): Promise<number | null>;
}
