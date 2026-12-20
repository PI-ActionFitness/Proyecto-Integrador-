import { describe, expect, it } from 'vitest';
import {
  EmptyLocationUpdateError,
  LocationCostCenterTakenError,
  LocationNameTakenError,
  LocationNotFoundError,
} from '../domain/location-errors.js';
import { adminActor, fakeRepo } from './location-test-helpers.js';
import { UpdateLocationUseCase } from './update-location.use-case.js';

describe('UpdateLocationUseCase', () => {
  it('sin ningún campo -> EmptyLocationUpdateError', async () => {
    const { port } = fakeRepo();
    await expect(
      new UpdateLocationUseCase(port).execute(adminActor, 'l1', {}, null),
    ).rejects.toThrow(EmptyLocationUpdateError);
  });

  it('sede inexistente o de otra empresa (findById null) -> 404', async () => {
    const { repo, port } = fakeRepo();
    repo.findById.mockResolvedValue(null);
    await expect(
      new UpdateLocationUseCase(port).execute(adminActor, 'l1', { name: 'Nueva' }, null),
    ).rejects.toThrow(LocationNotFoundError);
    expect(repo.findById).toHaveBeenCalledWith('c1', 'l1');
  });

  it('nameExists recibe exceptId = id de la propia sede', async () => {
    const { repo, port } = fakeRepo();
    await new UpdateLocationUseCase(port).execute(adminActor, 'l1', { name: 'SEDE NORTE' }, null);
    expect(repo.nameExists).toHaveBeenCalledWith('c1', 'SEDE NORTE', 'l1');
  });

  it('solo comprueba el campo que viene', async () => {
    const { repo, port } = fakeRepo();
    await new UpdateLocationUseCase(port).execute(
      adminActor,
      'l1',
      { costCenterCode: '046' },
      null,
    );
    expect(repo.nameExists).not.toHaveBeenCalled();
    expect(repo.costCenterCodeExists).toHaveBeenCalledWith('c1', '046', 'l1');
  });

  it('nombre o código de otra sede -> 409', async () => {
    const a = fakeRepo();
    a.repo.nameExists.mockResolvedValue(true);
    await expect(
      new UpdateLocationUseCase(a.port).execute(adminActor, 'l1', { name: 'X1' }, null),
    ).rejects.toThrow(LocationNameTakenError);
    const b = fakeRepo();
    b.repo.costCenterCodeExists.mockResolvedValue(true);
    await expect(
      new UpdateLocationUseCase(b.port).execute(adminActor, 'l1', { costCenterCode: '1' }, null),
    ).rejects.toThrow(LocationCostCenterTakenError);
    expect(b.repo.update).not.toHaveBeenCalled();
  });

  it('update devuelve null -> 404', async () => {
    const { repo, port } = fakeRepo();
    repo.update.mockResolvedValue(null);
    await expect(
      new UpdateLocationUseCase(port).execute(adminActor, 'l1', { name: 'Nueva' }, null),
    ).rejects.toThrow(LocationNotFoundError);
  });

  it('actualiza con companyId del actor y auditoría', async () => {
    const { repo, port } = fakeRepo();
    await new UpdateLocationUseCase(port).execute(adminActor, 'l1', { name: 'Nueva' }, '9.9.9.9');
    expect(repo.update).toHaveBeenCalledWith(
      'c1',
      'l1',
      { name: 'Nueva' },
      { actorUserId: 'u1', ipAddress: '9.9.9.9' },
    );
  });
});
