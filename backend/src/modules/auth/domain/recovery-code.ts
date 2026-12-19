/** Formato XXXX-XXXX-XXXX-XXXX con 16 caracteres Base32 RFC 4648 (80 bits). */
export const RECOVERY_CODE_INPUT_PATTERN = /^[A-Za-z2-7]{4}([-\s]?[A-Za-z2-7]{4}){3}$/;

/** Quita espacios y guiones y pasa a mayúsculas, para comparar el hash de forma estable. */
export function normalizeRecoveryCode(raw: string): string {
  return raw.replace(/[\s-]/g, '').toUpperCase();
}

/** 16 caracteres normalizados -> XXXX-XXXX-XXXX-XXXX. */
export function formatRecoveryCode(normalized: string): string {
  return normalized.match(/.{4}/g)?.join('-') ?? normalized;
}
