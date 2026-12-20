import { Injectable } from '@nestjs/common';
import type { Actor } from '../../../common/application/actor.js';
import type { Location } from '../domain/location.js';
import { LocationRepository } from '../domain/location.repository.js';
import { LocationNotFoundError } from '../domain/location-errors.js';
import { requireCompanyId } from './require-company-id.js';

@Injectable()
export class GetLocationUseCase {
  constructor(private readonly locations: LocationRepository) {}

  async execute(actor: Actor, id: string): Promise<Location> {
    // Sede de otra empresa = sede inexistente: el mismo 404.
    const location = await this.locations.findById(requireCompanyId(actor), id);
    if (!location) throw new LocationNotFoundError();
    return location;
  }
}
