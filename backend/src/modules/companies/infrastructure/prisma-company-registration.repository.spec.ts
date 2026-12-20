import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../../common/infrastructure/prisma/prisma.service.js';
import { Prisma } from '../../../generated/prisma/client.js';
import { AdminEmailTakenError, CompanyNitTakenError } from '../domain/company-errors.js';
import type { NewCompanyRegistration } from '../domain/company-registration.repository.js';
import { PrismaCompanyRegistrationRepository } from './prisma-company-registration.repository.js';

const data: NewCompanyRegistration = {
  company: {
    name: 'Gym',
    nit: '900123456',
    verificationDigit: 8,
    address: null,
    city: null,
    phone: null,
    taxRegime: null,
  },
  admin: { email: 'a@x.co', passwordHash: 'h1' },
  location: { name: 'Sede', costCenterCode: '001' },
};

const p2002 = () =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });

function setup(
  over: { company?: unknown; find?: unknown; user?: unknown; location?: unknown } = {},
) {
  const tx = {
    company: { create: vi.fn() },
    user: { findFirst: vi.fn(), create: vi.fn() },
    location: { create: vi.fn() },
  };
  const run = (m: ReturnType<typeof vi.fn>, v: unknown, ok: unknown) =>
    v instanceof Error ? m.mockRejectedValue(v) : m.mockResolvedValue(v ?? ok);
  run(tx.company.create, over.company, { id: 'c1', name: 'Gym' });
  tx.user.findFirst.mockResolvedValue(over.find ?? null);
  run(tx.user.create, over.user, { id: 'u1', email: 'a@x.co' });
  run(tx.location.create, over.location, { id: 'l1', name: 'Sede', costCenterCode: '001' });
  const prisma = { $transaction: vi.fn((cb: (t: typeof tx) => unknown) => cb(tx)) };
  const repo = new PrismaCompanyRegistrationRepository(prisma as unknown as PrismaService);
  return { tx, repo };
}

describe('PrismaCompanyRegistrationRepository', () => {
  it('camino feliz: asigna el companyId generado al ADMIN (ACTIVE) y a la sede', async () => {
    const { tx, repo } = setup();
    const result = await repo.registerWithInitialAdmin(data);
    expect(tx.user.create.mock.calls[0]![0].data).toMatchObject({
      companyId: 'c1',
      role: 'ADMIN',
      status: 'ACTIVE',
      password: 'h1',
    });
    // D-1 (HU-2.2): el PIN ya no se escribe
    expect(tx.user.create.mock.calls[0]![0].data).not.toHaveProperty('securityPin');
    expect(tx.location.create.mock.calls[0]![0].data).toMatchObject({ companyId: 'c1' });
    expect(result.company.id).toBe('c1');
    // select explícito: nunca se leen hashes de vuelta
    expect(tx.user.create.mock.calls[0]![0].select).toEqual({ id: true, email: true });
  });

  it('P2002 al crear la empresa -> CompanyNitTakenError', async () => {
    const { repo } = setup({ company: p2002() });
    await expect(repo.registerWithInitialAdmin(data)).rejects.toThrow(CompanyNitTakenError);
  });

  it('correo existente (sin distinguir mayúsculas) -> AdminEmailTakenError sin crear usuario', async () => {
    const { tx, repo } = setup({ find: { id: 'x' } });
    await expect(repo.registerWithInitialAdmin(data)).rejects.toThrow(AdminEmailTakenError);
    expect(tx.user.findFirst.mock.calls[0]![0].where.email).toEqual({
      equals: 'a@x.co',
      mode: 'insensitive',
    });
    expect(tx.user.create).not.toHaveBeenCalled();
  });

  it('P2002 al crear el usuario -> AdminEmailTakenError', async () => {
    const { repo } = setup({ user: p2002() });
    await expect(repo.registerWithInitialAdmin(data)).rejects.toThrow(AdminEmailTakenError);
  });

  it('P2002 al crear la sede se propaga como error inesperado (ADR-004: ya no hay único global de nombre)', async () => {
    const dup = p2002();
    const { repo } = setup({ location: dup });
    await expect(repo.registerWithInitialAdmin(data)).rejects.toBe(dup);
  });

  it.each(['company', 'user', 'location'] as const)(
    'otro error al crear %s se propaga tal cual (no es de dominio)',
    async (step) => {
      const boom = new Error('conexión perdida');
      const { repo } = setup({ [step]: boom });
      await expect(repo.registerWithInitialAdmin(data)).rejects.toBe(boom);
    },
  );

  it('P2003 (otro código de Prisma) no se traduce a conflicto', async () => {
    const other = new Prisma.PrismaClientKnownRequestError('fk', {
      code: 'P2003',
      clientVersion: 'test',
    });
    const { repo } = setup({ location: other });
    await expect(repo.registerWithInitialAdmin(data)).rejects.toBe(other);
  });
});
