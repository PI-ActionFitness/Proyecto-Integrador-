import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../../common/infrastructure/prisma/prisma.service.js';
import { TwoFactorAlreadyEnabledError } from '../domain/auth-errors.js';
import { PrismaAuthUserRepository } from './prisma-auth-user.repository.js';

const row = (over: Record<string, unknown> = {}) => ({
  id: 'u1',
  email: 'a@x.co',
  password: 'h',
  role: 'ADMIN',
  status: 'ACTIVE',
  companyId: 'c1',
  company: { isActive: true },
  employeeId: null,
  employee: null,
  tokenVersion: 1,
  totpEnabledAt: null,
  totpSecretEncrypted: null,
  totpLastUsedStep: null,
  ...over,
});

function setup() {
  const prisma = {
    user: { findMany: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn() },
  };
  return { prisma, repo: new PrismaAuthUserRepository(prisma as unknown as PrismaService) };
}

describe('PrismaAuthUserRepository', () => {
  it('busca por correo sin distinguir mayúsculas, con take 2 y select explícito (nunca contains)', async () => {
    const { prisma, repo } = setup();
    prisma.user.findMany.mockResolvedValue([row()]);
    const c = await repo.findLoginCandidateByEmail('a@x.co');
    const args = prisma.user.findMany.mock.calls[0]![0];
    expect(args.where).toEqual({ email: { equals: 'a@x.co', mode: 'insensitive' } });
    expect(args.take).toBe(2);
    expect(args.select.password).toBe(true);
    expect(args.select).not.toHaveProperty('securityPin');
    expect(c).toMatchObject({
      id: 'u1',
      passwordHash: 'h',
      companyActive: true,
      totpEnabled: false,
    });
  });

  it('0 o más de 1 coincidencia -> null', async () => {
    const { prisma, repo } = setup();
    prisma.user.findMany.mockResolvedValue([]);
    expect(await repo.findLoginCandidateByEmail('a@x.co')).toBeNull();
    prisma.user.findMany.mockResolvedValue([row(), row({ id: 'u2' })]);
    expect(await repo.findLoginCandidateByEmail('a@x.co')).toBeNull();
  });

  it('SUPER_ADMIN: companyActive null', async () => {
    const { prisma, repo } = setup();
    prisma.user.findMany.mockResolvedValue([
      row({ role: 'SUPER_ADMIN', companyId: null, company: null }),
    ]);
    expect(await repo.findLoginCandidateByEmail('a@x.co')).toMatchObject({
      companyId: null,
      companyActive: null,
    });
  });

  it('findActorState no expone hash ni secreto', async () => {
    const { prisma, repo } = setup();
    prisma.user.findUnique.mockResolvedValue(
      row({ totpSecretEncrypted: 'enc', totpEnabledAt: new Date() }),
    );
    const state = await repo.findActorState('u1');
    expect(state).not.toHaveProperty('passwordHash');
    expect(state).not.toHaveProperty('totpSecretEncrypted');
    expect(state?.totpEnabled).toBe(true);
  });

  it('markTotpStepUsed: actualización condicional por paso mayor', async () => {
    const { prisma, repo } = setup();
    prisma.user.updateMany.mockResolvedValue({ count: 1 });
    expect(await repo.markTotpStepUsed('u1', 50)).toBe(true);
    expect(prisma.user.updateMany.mock.calls[0]![0].where).toEqual({
      id: 'u1',
      OR: [{ totpLastUsedStep: null }, { totpLastUsedStep: { lt: 50 } }],
    });
    prisma.user.updateMany.mockResolvedValue({ count: 0 });
    expect(await repo.markTotpStepUsed('u1', 50)).toBe(false);
  });

  it('savePendingTotpSecret: 0 filas (2FA activo) -> 409', async () => {
    const { prisma, repo } = setup();
    prisma.user.updateMany.mockResolvedValue({ count: 0 });
    await expect(repo.savePendingTotpSecret('u1', 'enc')).rejects.toThrow(
      TwoFactorAlreadyEnabledError,
    );
    expect(prisma.user.updateMany.mock.calls[0]![0].where).toEqual({
      id: 'u1',
      totpEnabledAt: null,
    });
  });
});
