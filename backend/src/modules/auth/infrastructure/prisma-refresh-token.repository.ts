import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/infrastructure/prisma/prisma.service.js';
import {
  RefreshTokenRepository,
  type StoredRefreshToken,
} from '../domain/refresh-token.repository.js';

@Injectable()
export class PrismaRefreshTokenRepository extends RefreshTokenRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async create(data: {
    userId: string;
    familyId: string;
    tokenHash: string;
    expiresAt: Date;
    ipAddress: string | null;
    userAgent: string | null;
  }): Promise<void> {
    await this.prisma.refreshToken.create({ data });
  }

  findByHash(tokenHash: string): Promise<StoredRefreshToken | null> {
    return this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        userId: true,
        familyId: true,
        expiresAt: true,
        rotatedAt: true,
        revokedAt: true,
      },
    });
  }

  rotate(
    currentId: string,
    next: { tokenHash: string; ipAddress: string | null; userAgent: string | null },
  ): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const now = new Date();
      // Solo gana una petición concurrente: la otra ve count 0 y se trata como reuso.
      const { count } = await tx.refreshToken.updateMany({
        where: { id: currentId, rotatedAt: null, revokedAt: null, expiresAt: { gt: now } },
        data: { rotatedAt: now },
      });
      if (count === 0) return false;
      const current = await tx.refreshToken.findUniqueOrThrow({
        where: { id: currentId },
        select: { userId: true, familyId: true, expiresAt: true },
      });
      await tx.refreshToken.create({ data: { ...current, ...next } });
      return true;
    });
  }

  async revokeFamily(familyId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
