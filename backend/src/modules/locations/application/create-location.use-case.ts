import { Injectable } from '@nestjs/common';
import type { Actor } from '../../../common/application/actor.js';
import type { Location } from '../domain/location.js';
import { LocationRepository } from '../domain/location.repository.js';
import { LocationCostCenterTakenError, LocationNameTakenError } from '../domain/location-errors.js';
import { requireCompanyId } from './require-company-id.js';

export interface CreateLocationCommand {
  name: string;
  costCenterCode: string;
}

@Injectable()
export class CreateLocationUseCase {
  constructor(private readonly locations: LocationRepository) {}

  async execute(
    actor: Actor,
    command: CreateLocationCommand,
    ipAddress: string | null,
  ): Promise<Location> {
    // La empresa sale del token, nunca del cuerpo de la petición.
    const companyId = requireCompanyId(actor);
    // Si el nombre y el código están repetidos, responde el error del nombre (orden fijo).
    if (await this.locations.nameExists(companyId, command.name)) {
      throw new LocationNameTakenError();
    }
    if (await this.locations.costCenterCodeExists(companyId, command.costCenterCode)) {
      throw new LocationCostCenterTakenError();
    }
    return this.locations.create(companyId, command, { actorUserId: actor.userId, ipAddress });
  }
}
