import { Injectable } from '@nestjs/common';
import { RefreshTokenRepository } from '../domain/refresh-token.repository.js';
import { OpaqueTokens } from './opaque-tokens.js';

/** Idempotente: sin token o con token desconocido no hace nada. */
@Injectable()
export class LogoutUseCase {
  constructor(
    private readonly refreshTokens: RefreshTokenRepository,
    private readonly opaque: OpaqueTokens,
  ) {}

  async execute(refreshToken: string | null): Promise<void> {
    if (!refreshToken) return;
    const stored = await this.refreshTokens.findByHash(this.opaque.sha256(refreshToken));
    if (stored) await this.refreshTokens.revokeFamily(stored.familyId);
  }
}
