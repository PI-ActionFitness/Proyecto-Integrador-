import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../../common/infrastructure/prisma/prisma.service.js';
import { Prisma } from '../../../generated/prisma/client.js';
import {
  LastActiveLocationError,
  LocationCostCenterTakenError,
  LocationNameTakenError,
} from '../domain/location-errors.js';
import { PrismaLocationRepository } from './prisma-location.repository.js';

const audit = { actorUserId: 'u1', ipAddress: '1.2.3.4' };
const row = (over: Record<string, unknown> = {}) => ({
  id: 'l1',
  companyId: 'c1',
  name: 'Sede Norte',
  costCenterCode: '075',
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...over,
});
const p2002 = () =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });

function setup() {
  const calls: string[] = [];
  const tx = {
    location: {
      create: vi.fn().mockResolvedValue(row()),
      findFirst: vi.fn().mockResolvedValue(row()),
      update: vi
        .fn()
        .mockImplementation((a: { data: Record<string, unknown> }) => Promise.resolve(row(a.data))),
      count: vi.fn().mockImplementation(() => {
        calls.push('count');
        return Promise.resolve(2);
      }),
    },
    company: {
      update: vi.fn().mockImplementation(() => {
        calls.push('company.update');
        return Promise.resolve({});
      }),
    },
    auditLog: { create: vi.fn().mockResolvedValue({}) },
  };
  const prisma = {
    location: {
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([row()]),
      count: vi.fn().mockResolvedValue(1),
    },
    $transaction: vi.fn((arg: unknown) =>
      typeof arg === 'function' ? (arg as (t: typeof tx) => unknown)(tx) : Promise.all(arg as []),
    ),
  };
  const repo = new PrismaLocationRepository(prisma as unknown as PrismaService);
  return { tx, prisma, repo, calls };
}

describe('PrismaLocationRepository', () => {
  it('findById filtra por id y companyId', async () => {
    const { prisma, repo } = setup();
    await repo.findById('c1', 'l1');
    expect(prisma.location.findFirst).toHaveBeenCalledWith({
      where: { id: 'l1', companyId: 'c1' },
    });
  });

  it('list: companyId en el where, orden por nombre, skip/take y mismo where en el total', async () => {
    const { prisma, repo } = setup();
    const result = await repo.list('c1', { isActive: true, page: 3, pageSize: 10 });
    expect(prisma.location.findMany).toHaveBeenCalledWith({
      where: { companyId: 'c1', isActive: true },
      orderBy: { name: 'asc' },
      skip: 20,
      take: 10,
    });
    expect(prisma.location.count).toHaveBeenCalledWith({
      where: { companyId: 'c1', isActive: true },
    });
    expect(result.total).toBe(1);
  });

  it('list sin filtro no pone isActive en el where', async () => {
    const { prisma, repo } = setup();
    await repo.list('c1', { page: 1, pageSize: 20 });
    expect(prisma.location.count).toHaveBeenCalledWith({ where: { companyId: 'c1' } });
  });

  it('nameExists: sin distinguir mayúsculas, con companyId y excluyendo la propia sede', async () => {
    const { prisma, repo } = setup();
    await repo.nameExists('c1', 'norte', 'l9');
    expect(prisma.location.findFirst.mock.calls[0]![0].where).toEqual({
      companyId: 'c1',
      name: { equals: 'norte', mode: 'insensitive' },
      id: { not: 'l9' },
    });
  });

  it('costCenterCodeExists: con companyId y sin exceptId', async () => {
    const { prisma, repo } = setup();
    prisma.location.findFirst.mockResolvedValue({ id: 'x' });
    expect(await repo.costCenterCodeExists('c1', '075')).toBe(true);
    expect(prisma.location.findFirst.mock.calls[0]![0].where).toEqual({
      companyId: 'c1',
      costCenterCode: { equals: '075', mode: 'insensitive' },
    });
  });

  it('create: guarda con el companyId y escribe CREATE_LOCATION en la misma transacción', async () => {
    const { tx, prisma, repo } = setup();
    await repo.create('c1', { name: 'Sede Norte', costCenterCode: '075' }, audit);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.location.create.mock.calls[0]![0].data).toMatchObject({ companyId: 'c1' });
    expect(tx.auditLog.create.mock.calls[0]![0].data).toMatchObject({
      action: 'CREATE_LOCATION',
      resource: 'Location:l1',
      userId: 'u1',
      companyId: 'c1',
      ipAddress: '1.2.3.4',
    });
  });

  it('create: P2002 -> error de nombre si el nombre existe, si no de código', async () => {
    const a = setup();
    a.tx.location.create.mockRejectedValue(p2002());
    a.prisma.location.findFirst.mockResolvedValue({ id: 'x' });
    await expect(a.repo.create('c1', { name: 'N1', costCenterCode: '1' }, audit)).rejects.toThrow(
      LocationNameTakenError,
    );
    const b = setup();
    b.tx.location.create.mockRejectedValue(p2002());
    await expect(b.repo.create('c1', { name: 'N1', costCenterCode: '1' }, audit)).rejects.toThrow(
      LocationCostCenterTakenError,
    );
  });

  it('create: un error que no es P2002 se propaga igual', async () => {
    const { tx, repo } = setup();
    tx.location.create.mockRejectedValue(new Error('boom'));
    await expect(repo.create('c1', { name: 'N1', costCenterCode: '1' }, audit)).rejects.toThrow(
      'boom',
    );
  });

  it('update: where con id y companyId; AuditLog solo con los campos que cambian', async () => {
    const { tx, repo } = setup();
    await repo.update('c1', 'l1', { name: 'Nueva', costCenterCode: '075' }, audit);
    expect(tx.location.findFirst).toHaveBeenCalledWith({ where: { id: 'l1', companyId: 'c1' } });
    expect(tx.location.update.mock.calls[0]![0].where).toEqual({ id: 'l1', companyId: 'c1' });
    expect(tx.auditLog.create.mock.calls[0]![0].data).toMatchObject({
      action: 'UPDATE_LOCATION',
      oldValues: { name: 'Sede Norte' },
      newValues: { name: 'Nueva' },
    });
  });

  it('update: sede de otra empresa -> null sin escribir', async () => {
    const { tx, repo } = setup();
    tx.location.findFirst.mockResolvedValue(null);
    expect(await repo.update('c1', 'l1', { name: 'Nueva' }, audit)).toBeNull();
    expect(tx.location.update).not.toHaveBeenCalled();
    expect(tx.auditLog.create).not.toHaveBeenCalled();
  });

  it('update: P2002 solo del código (no vino name) -> error de código', async () => {
    const { tx, prisma, repo } = setup();
    tx.location.update.mockRejectedValue(p2002());
    await expect(repo.update('c1', 'l1', { costCenterCode: '046' }, audit)).rejects.toThrow(
      LocationCostCenterTakenError,
    );
    expect(prisma.location.findFirst).not.toHaveBeenCalled();
  });

  it('desactivar: bloquea la empresa ANTES de contar y audita DEACTIVATE_LOCATION', async () => {
    const { tx, calls, repo } = setup();
    await repo.changeStatus('c1', 'l1', false, audit);
    expect(calls).toEqual(['company.update', 'count']);
    expect(tx.company.update.mock.calls[0]![0].where).toEqual({ id: 'c1' });
    expect(tx.location.count).toHaveBeenCalledWith({ where: { companyId: 'c1', isActive: true } });
    expect(tx.auditLog.create.mock.calls[0]![0].data).toMatchObject({
      action: 'DEACTIVATE_LOCATION',
      oldValues: { isActive: true },
      newValues: { isActive: false },
    });
  });

  it('desactivar la última activa -> LastActiveLocationError y nada se guarda', async () => {
    const { tx, repo } = setup();
    tx.location.count.mockResolvedValue(1);
    await expect(repo.changeStatus('c1', 'l1', false, audit)).rejects.toThrow(
      LastActiveLocationError,
    );
    expect(tx.location.update).not.toHaveBeenCalled();
    expect(tx.auditLog.create).not.toHaveBeenCalled();
  });

  it('activar no bloquea ni cuenta y audita ACTIVATE_LOCATION', async () => {
    const { tx, repo } = setup();
    tx.location.findFirst.mockResolvedValue(row({ isActive: false }));
    await repo.changeStatus('c1', 'l1', true, audit);
    expect(tx.company.update).not.toHaveBeenCalled();
    expect(tx.location.count).not.toHaveBeenCalled();
    expect(tx.auditLog.create.mock.calls[0]![0].data.action).toBe('ACTIVATE_LOCATION');
  });

  it('cambiar estado de una sede de otra empresa -> null', async () => {
    const { tx, repo } = setup();
    tx.location.findFirst.mockResolvedValue(null);
    expect(await repo.changeStatus('c1', 'l1', true, audit)).toBeNull();
    expect(tx.location.update).not.toHaveBeenCalled();
  });
});
