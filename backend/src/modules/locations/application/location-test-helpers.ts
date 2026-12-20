import { vi } from 'vitest';
import type { Actor } from '../../../common/application/actor.js';
import type { Location } from '../domain/location.js';
import type { LocationRepository } from '../domain/location.repository.js';

export const adminActor: Actor = {
  userId: 'u1',
  role: 'ADMIN',
  companyId: 'c1',
  employeeId: null,
};

export const superAdminActor: Actor = {
  userId: 'sa',
  role: 'SUPER_ADMIN',
  companyId: null,
  employeeId: null,
};

export const location = (over: Partial<Location> = {}): Location => ({
  id: 'l1',
  companyId: 'c1',
  name: 'Sede Norte',
  costCenterCode: '075',
  isActive: true,
  createdAt: new Date('2026-12-20T15:00:00Z'),
  updatedAt: new Date('2026-12-20T15:00:00Z'),
  ...over,
});

/** Repositorio simulado: por defecto nada está repetido y la sede existe. */
export function fakeRepo() {
  const repo = {
    findById: vi.fn().mockResolvedValue(location()),
    list: vi.fn().mockResolvedValue({ items: [location()], total: 1 }),
    nameExists: vi.fn().mockResolvedValue(false),
    costCenterCodeExists: vi.fn().mockResolvedValue(false),
    create: vi.fn().mockResolvedValue(location()),
    update: vi.fn().mockResolvedValue(location()),
    changeStatus: vi.fn().mockResolvedValue(location({ isActive: false })),
  };
  return { repo, port: repo as unknown as LocationRepository };
}
