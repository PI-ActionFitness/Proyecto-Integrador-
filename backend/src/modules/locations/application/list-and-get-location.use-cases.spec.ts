import { describe, expect, it } from 'vitest';
import { CompanyRequiredError, LocationNotFoundError } from '../domain/location-errors.js';
import { GetLocationUseCase } from './get-location.use-case.js';
import { ListActiveLocationsUseCase } from './list-active-locations.use-case.js';
import { ListLocationsUseCase } from './list-locations.use-case.js';
import { adminActor, fakeRepo, superAdminActor } from './location-test-helpers.js';

describe('ListLocationsUseCase', () => {
  it('pasa companyId del actor, página y filtro', async () => {
    const { repo, port } = fakeRepo();
    await new ListLocationsUseCase(port).execute(adminActor, {
      isActive: false,
      page: 2,
      pageSize: 5,
    });
    expect(repo.list).toHaveBeenCalledWith('c1', { isActive: false, page: 2, pageSize: 5 });
  });

  it('actor sin empresa -> CompanyRequiredError', () => {
    const { port } = fakeRepo();
    expect(() =>
      new ListLocationsUseCase(port).execute(superAdminActor, { page: 1, pageSize: 20 }),
    ).toThrow(CompanyRequiredError);
  });
});

describe('ListActiveLocationsUseCase', () => {
  it('fuerza isActive: true', async () => {
    const { repo, port } = fakeRepo();
    await new ListActiveLocationsUseCase(port).execute(adminActor, { page: 1, pageSize: 100 });
    expect(repo.list).toHaveBeenCalledWith('c1', { page: 1, pageSize: 100, isActive: true });
  });
});

describe('GetLocationUseCase', () => {
  it('busca por companyId e id', async () => {
    const { repo, port } = fakeRepo();
    await new GetLocationUseCase(port).execute(adminActor, 'l1');
    expect(repo.findById).toHaveBeenCalledWith('c1', 'l1');
  });

  it('null -> LocationNotFoundError', async () => {
    const { repo, port } = fakeRepo();
    repo.findById.mockResolvedValue(null);
    await expect(new GetLocationUseCase(port).execute(adminActor, 'x')).rejects.toThrow(
      LocationNotFoundError,
    );
  });
});
