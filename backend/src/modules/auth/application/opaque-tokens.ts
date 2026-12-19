/** Puerto de valores aleatorios y hashes: refresh token, códigos de recuperación y SHA-256. */
export abstract class OpaqueTokens {
  abstract newRefreshToken(): { token: string; hash: string };
  /** Códigos con formato XXXX-XXXX-XXXX-XXXX. */
  abstract newRecoveryCodes(count: number): string[];
  abstract sha256(value: string): string;
  /** UUID v4 (familia de refresh). */
  abstract newFamilyId(): string;
}
