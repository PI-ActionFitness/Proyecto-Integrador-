import { Injectable } from '@nestjs/common';
import type { Actor } from '../../../common/application/actor.js';
import type { Location } from '../domain/location.js';
import { LocationRepository } from '../domain/location.repository.js';
import { requireCompanyId } from './require-company-id.js';

export interface ListLocationsQuery {
  isActive?: boolean;
  page: number;
  pageSize: number;
}

@Injectable()
export class ListLocationsUseCase {
  constructor(private readonly locations: LocationRepository) {}

  execute(actor: Actor, query: ListLocationsQuery): Promise<{ items: Location[]; total: number }> {
    return this.locations.list(requireCompanyId(actor), query);
  }
}
