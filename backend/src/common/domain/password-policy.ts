export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 64;
/** bcrypt solo usa los primeros 72 bytes. */
export const PASSWORD_MAX_BYTES = 72;
/** Mayúscula, minúscula y número. */
export const PASSWORD_PATTERN = /(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])/;

export function isStrongPassword(value: string): boolean {
  return (
    value.length >= PASSWORD_MIN_LENGTH &&
    value.length <= PASSWORD_MAX_LENGTH &&
    Buffer.byteLength(value, 'utf8') <= PASSWORD_MAX_BYTES &&
    PASSWORD_PATTERN.test(value)
  );
}
