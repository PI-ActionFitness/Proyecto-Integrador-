import { describe, expect, it } from 'vitest';
import {
  CompanyRequiredError,
  LocationCostCenterTakenError,
  LocationNameTakenError,
} from '../domain/location-errors.js';
import { CreateLocationUseCase } from './create-location.use-case.js';
import { adminActor, fakeRepo, superAdminActor } from './location-test-helpers.js';

const command = { name: 'Sede Norte', costCenterCode: '075' };

describe('CreateLocationUseCase', () => {
  it('crea con el companyId del actor y pasa usuario e IP a la auditoría', async () => {
    const { repo, port } = fakeRepo();
    await new CreateLocationUseCase(port).execute(adminActor, command, '1.2.3.4');
    expect(repo.nameExists).toHaveBeenCalledWith('c1', 'Sede Norte');
    expect(repo.create).toHaveBeenCalledWith('c1', command, {
      actorUserId: 'u1',
      ipAddress: '1.2.3.4',
    });
  });

  it('nombre repetido -> LocationNameTakenError y no crea', async () => {
    const { repo, port } = fakeRepo();
    repo.nameExists.mockResolvedValue(true);
    await expect(
      new CreateLocationUseCase(port).execute(adminActor, command, null),
    ).rejects.toThrow(LocationNameTakenError);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('código repetido -> LocationCostCenterTakenError', async () => {
    const { repo, port } = fakeRepo();
    repo.costCenterCodeExists.mockResolvedValue(true);
    await expect(
      new CreateLocationUseCase(port).execute(adminActor, command, null),
    ).rejects.toThrow(LocationCostCenterTakenError);
  });

  it('nombre y código repetidos -> responde el error del nombre', async () => {
    const { repo, port } = fakeRepo();
    repo.nameExists.mockResolvedValue(true);
    repo.costCenterCodeExists.mockResolvedValue(true);
    await expect(
      new CreateLocationUseCase(port).execute(adminActor, command, null),
    ).rejects.toThrow(LocationNameTakenError);
  });

  it('actor sin empresa -> CompanyRequiredError', async () => {
    const { repo, port } = fakeRepo();
    await expect(
      new CreateLocationUseCase(port).execute(superAdminActor, command, null),
    ).rejects.toThrow(CompanyRequiredError);
    expect(repo.nameExists).not.toHaveBeenCalled();
  });
});
