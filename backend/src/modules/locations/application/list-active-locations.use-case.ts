import { Injectable } from '@nestjs/common';
import type { Actor } from '../../../common/application/actor.js';
import type { Location } from '../domain/location.js';
import { LocationRepository } from '../domain/location.repository.js';
import { requireCompanyId } from './require-company-id.js';

@Injectable()
export class ListActiveLocationsUseCase {
  constructor(private readonly locations: LocationRepository) {}

  /** Siempre solo activas: es la lista para los formularios (ADMIN y EMPLOYEE). */
  execute(
    actor: Actor,
    query: { page: number; pageSize: number },
  ): Promise<{ items: Location[]; total: number }> {
    return this.locations.list(requireCompanyId(actor), { ...query, isActive: true });
  }
}
