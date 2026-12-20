import { Injectable } from '@nestjs/common';
import type { Actor } from '../../../common/application/actor.js';
import type { Location } from '../domain/location.js';
import { LocationRepository } from '../domain/location.repository.js';
import {
  EmptyLocationUpdateError,
  LocationCostCenterTakenError,
  LocationNameTakenError,
  LocationNotFoundError,
} from '../domain/location-errors.js';
import { requireCompanyId } from './require-company-id.js';

export interface UpdateLocationCommand {
  name?: string;
  costCenterCode?: string;
}

@Injectable()
export class UpdateLocationUseCase {
  constructor(private readonly locations: LocationRepository) {}

  async execute(
    actor: Actor,
    id: string,
    command: UpdateLocationCommand,
    ipAddress: string | null,
  ): Promise<Location> {
    const companyId = requireCompanyId(actor);
    if (command.name === undefined && command.costCenterCode === undefined) {
      throw new EmptyLocationUpdateError();
    }
    if (!(await this.locations.findById(companyId, id))) throw new LocationNotFoundError();

    // exceptId = la propia sede: puede "cambiarse" a su mismo nombre con otras mayúsculas.
    if (
      command.name !== undefined &&
      (await this.locations.nameExists(companyId, command.name, id))
    ) {
      throw new LocationNameTakenError();
    }
    if (
      command.costCenterCode !== undefined &&
      (await this.locations.costCenterCodeExists(companyId, command.costCenterCode, id))
    ) {
      throw new LocationCostCenterTakenError();
    }

    const updated = await this.locations.update(companyId, id, command, {
      actorUserId: actor.userId,
      ipAddress,
    });
    if (!updated) throw new LocationNotFoundError();
    return updated;
  }
}
