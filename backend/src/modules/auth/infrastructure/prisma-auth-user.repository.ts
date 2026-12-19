import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/infrastructure/prisma/prisma.service.js';
import { Prisma } from '../../../generated/prisma/client.js';
import { type ActorState, type LoginCandidate, toActorState } from '../domain/auth-user.js';
import { TwoFactorAlreadyEnabledError } from '../domain/auth-errors.js';
import { AuthUserRepository } from '../domain/auth-user.repository.js';

// select explícito: nunca se leen campos que no se usan (securityPin, etc.).
const candidateSelect = {
  id: true,
  email: true,
  password: true,
  role: true,
  status: true,
  companyId: true,
  company: { select: { isActive: true } },
  employeeId: true,
  employee: { select: { isActive: true } },
  tokenVersion: true,
  totpEnabledAt: true,
  totpSecretEncrypted: true,
  totpLastUsedStep: true,
} satisfies Prisma.UserSelect;

type CandidateRow = Prisma.UserGetPayload<{ select: typeof candidateSelect }>;

function toCandidate(row: CandidateRow): LoginCandidate {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password,
    role: row.role,
    status: row.status,
    companyId: row.companyId,
    companyActive: row.company?.isActive ?? null,
    employeeId: row.employeeId,
    employeeActive: row.employee?.isActive ?? null,
    tokenVersion: row.tokenVersion,
    totpEnabled: row.totpEnabledAt !== null,
    totpSecretEncrypted: row.totpSecretEncrypted,
    totpLastUsedStep: row.totpLastUsedStep,
  };
}

@Injectable()
export class PrismaAuthUserRepository extends AuthUserRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async findLoginCandidateByEmail(email: string): Promise<LoginCandidate | null> {
    // Igualdad sin mayúsculas, nunca `contains` (AGENTS §8.1). take 2: ambigüedad => null.
    const rows = await this.prisma.user.findMany({
      where: { email: { equals: email, mode: 'insensitive' } },
      take: 2,
      select: candidateSelect,
    });
    const [only] = rows;
    return rows.length === 1 && only ? toCandidate(only) : null;
  }

  async findLoginCandidateById(userId: string): Promise<LoginCandidate | null> {
    const row = await this.prisma.user.findUnique({
      where: { id: userId },
      select: candidateSelect,
    });
    return row ? toCandidate(row) : null;
  }

  async findActorState(userId: string): Promise<ActorState | null> {
    const candidate = await this.findLoginCandidateById(userId);
    return candidate ? toActorState(candidate) : null;
  }

  async savePendingTotpSecret(userId: string, encrypted: string): Promise<void> {
    const { count } = await this.prisma.user.updateMany({
      where: { id: userId, totpEnabledAt: null },
      data: { totpSecretEncrypted: encrypted },
    });
    if (count === 0) throw new TwoFactorAlreadyEnabledError();
  }

  async markTotpStepUsed(userId: string, step: number): Promise<boolean> {
    const { count } = await this.prisma.user.updateMany({
      where: {
        id: userId,
        OR: [{ totpLastUsedStep: null }, { totpLastUsedStep: { lt: step } }],
      },
      data: { totpLastUsedStep: step },
    });
    return count === 1;
  }

  enableTotp(userId: string, step: number, recoveryCodeHashes: string[]): Promise<number> {
    return this.prisma.$transaction(async (tx) => {
      // Condicionado a totpEnabledAt null: una doble confirmación concurrente => 409.
      const { count } = await tx.user.updateMany({
        where: { id: userId, totpEnabledAt: null, totpSecretEncrypted: { not: null } },
        data: {
          totpEnabledAt: new Date(),
          totpLastUsedStep: step,
          tokenVersion: { increment: 1 },
        },
      });
      if (count === 0) throw new TwoFactorAlreadyEnabledError();
      await tx.recoveryCode.deleteMany({ where: { userId } });
      await tx.recoveryCode.createMany({
        data: recoveryCodeHashes.map((codeHash) => ({ userId, codeHash })),
      });
      const user = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { tokenVersion: true },
      });
      return user.tokenVersion;
    });
  }

  replaceRecoveryCodes(userId: string, hashes: string[]): Promise<void> {
    return this.prisma.$transaction(async (tx) => {
      await tx.recoveryCode.deleteMany({ where: { userId } });
      await tx.recoveryCode.createMany({ data: hashes.map((codeHash) => ({ userId, codeHash })) });
    });
  }

  async consumeRecoveryCode(userId: string, codeHash: string): Promise<boolean> {
    const { count } = await this.prisma.recoveryCode.updateMany({
      where: { userId, codeHash, usedAt: null },
      data: { usedAt: new Date() },
    });
    return count === 1;
  }

  countUnusedRecoveryCodes(userId: string): Promise<number> {
    return this.prisma.recoveryCode.count({ where: { userId, usedAt: null } });
  }

  resetTwoFactor(userId: string): Promise<void> {
    return this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          totpSecretEncrypted: null,
          totpEnabledAt: null,
          totpLastUsedStep: null,
          tokenVersion: { increment: 1 },
        },
      });
      await tx.recoveryCode.deleteMany({ where: { userId } });
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
  }

  revokeAllSessions(userId: string): Promise<void> {
    return this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { tokenVersion: { increment: 1 } } });
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
  }
}
