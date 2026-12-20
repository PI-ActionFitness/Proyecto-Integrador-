import { Module } from '@nestjs/common';
import { ChangeLocationStatusUseCase } from './application/change-location-status.use-case.js';
import { CreateLocationUseCase } from './application/create-location.use-case.js';
import { GetLocationUseCase } from './application/get-location.use-case.js';
import { ListActiveLocationsUseCase } from './application/list-active-locations.use-case.js';
import { ListLocationsUseCase } from './application/list-locations.use-case.js';
import { UpdateLocationUseCase } from './application/update-location.use-case.js';
import { LocationRepository } from './domain/location.repository.js';
import { PrismaLocationRepository } from './infrastructure/prisma-location.repository.js';
import { LocationsController } from './presentation/locations.controller.js';

@Module({
  controllers: [LocationsController],
  providers: [
    CreateLocationUseCase,
    ListLocationsUseCase,
    ListActiveLocationsUseCase,
    GetLocationUseCase,
    UpdateLocationUseCase,
    ChangeLocationStatusUseCase,
    { provide: LocationRepository, useClass: PrismaLocationRepository },
  ],
})
export class LocationsModule {}
