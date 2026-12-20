import { describe, expect, it } from 'vitest';
import { LastActiveLocationError, LocationNotFoundError } from '../domain/location-errors.js';
import { ChangeLocationStatusUseCase } from './change-location-status.use-case.js';
import { adminActor, fakeRepo, location } from './location-test-helpers.js';

describe('ChangeLocationStatusUseCase', () => {
  it('sede inexistente -> 404', async () => {
    const { repo, port } = fakeRepo();
    repo.findById.mockResolvedValue(null);
    await expect(
      new ChangeLocationStatusUseCase(port).execute(adminActor, 'l1', false, null),
    ).rejects.toThrow(LocationNotFoundError);
  });

  it('ya tiene ese estado -> devuelve la sede sin llamar a changeStatus', async () => {
    const { repo, port } = fakeRepo();
    repo.findById.mockResolvedValue(location({ isActive: false }));
    const result = await new ChangeLocationStatusUseCase(port).execute(
      adminActor,
      'l1',
      false,
      null,
    );
    expect(result.isActive).toBe(false);
    expect(repo.changeStatus).not.toHaveBeenCalled();
  });

  it('cambia el estado con companyId del actor y auditoría', async () => {
    const { repo, port } = fakeRepo();
    await new ChangeLocationStatusUseCase(port).execute(adminActor, 'l1', false, '1.1.1.1');
    expect(repo.changeStatus).toHaveBeenCalledWith('c1', 'l1', false, {
      actorUserId: 'u1',
      ipAddress: '1.1.1.1',
    });
  });

  it('propaga LastActiveLocationError', async () => {
    const { repo, port } = fakeRepo();
    repo.changeStatus.mockRejectedValue(new LastActiveLocationError());
    await expect(
      new ChangeLocationStatusUseCase(port).execute(adminActor, 'l1', false, null),
    ).rejects.toThrow(LastActiveLocationError);
  });

  it('changeStatus null -> 404', async () => {
    const { repo, port } = fakeRepo();
    repo.changeStatus.mockResolvedValue(null);
    await expect(
      new ChangeLocationStatusUseCase(port).execute(adminActor, 'l1', false, null),
    ).rejects.toThrow(LocationNotFoundError);
  });
});
