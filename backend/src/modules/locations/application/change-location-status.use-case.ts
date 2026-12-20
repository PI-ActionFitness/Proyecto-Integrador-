import { Injectable } from '@nestjs/common';
import type { Actor } from '../../../common/application/actor.js';
import type { Location } from '../domain/location.js';
import { LocationRepository } from '../domain/location.repository.js';
import { LocationNotFoundError } from '../domain/location-errors.js';
import { requireCompanyId } from './require-company-id.js';

@Injectable()
export class ChangeLocationStatusUseCase {
  constructor(private readonly locations: LocationRepository) {}

  async execute(
    actor: Actor,
    id: string,
    isActive: boolean,
    ipAddress: string | null,
  ): Promise<Location> {
    const companyId = requireCompanyId(actor);
    const current = await this.locations.findById(companyId, id);
    if (!current) throw new LocationNotFoundError();
    // Ya tiene ese estado: se devuelve tal cual, sin escribir ni auditar (C-8).
    if (current.isActive === isActive) return current;

    // La regla "no desactivar la última sede activa" la aplica el repositorio dentro de su transacción.
    const changed = await this.locations.changeStatus(companyId, id, isActive, {
      actorUserId: actor.userId,
      ipAddress,
    });
    if (!changed) throw new LocationNotFoundError();
    return changed;
  }
}
