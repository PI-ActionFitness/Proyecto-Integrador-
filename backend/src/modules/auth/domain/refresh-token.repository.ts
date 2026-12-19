export interface StoredRefreshToken {
  id: string;
  userId: string;
  familyId: string;
  expiresAt: Date;
  rotatedAt: Date | null;
  revokedAt: Date | null;
}

export abstract class RefreshTokenRepository {
  abstract create(data: {
    userId: string;
    familyId: string;
    tokenHash: string;
    expiresAt: Date;
    ipAddress: string | null;
    userAgent: string | null;
  }): Promise<void>;
  abstract findByHash(tokenHash: string): Promise<StoredRefreshToken | null>;
  /**
   * Transacción: marca rotatedAt en el actual SOLO si sigue vigente y crea el nuevo con el mismo
   * familyId y expiresAt. false = carrera o reuso.
   */
  abstract rotate(
    currentId: string,
    next: { tokenHash: string; ipAddress: string | null; userAgent: string | null },
  ): Promise<boolean>;
  abstract revokeFamily(familyId: string): Promise<void>;
}
