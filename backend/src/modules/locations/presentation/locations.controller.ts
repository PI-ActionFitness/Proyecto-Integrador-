import { Body, Controller, Get, HttpCode, Ip, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Actor } from '../../../common/application/actor.js';
import {
  ApiEnvelopeResponse,
  ApiErrorResponseDto,
  ApiPaginatedResponse,
} from '../../../common/presentation/api-envelope.js';
import { CurrentActor } from '../../../common/presentation/current-actor.decorator.js';
import { Paginated } from '../../../common/presentation/paginated.js';
import { Roles } from '../../../common/presentation/roles.decorator.js';
import { ChangeLocationStatusUseCase } from '../application/change-location-status.use-case.js';
import { CreateLocationUseCase } from '../application/create-location.use-case.js';
import { GetLocationUseCase } from '../application/get-location.use-case.js';
import { ListActiveLocationsUseCase } from '../application/list-active-locations.use-case.js';
import { ListLocationsUseCase } from '../application/list-locations.use-case.js';
import { UpdateLocationUseCase } from '../application/update-location.use-case.js';
import {
  ChangeLocationStatusRequestDto,
  CreateLocationRequestDto,
  ListLocationsQueryDto,
  PaginationQueryDto,
  UpdateLocationRequestDto,
} from './dto/location-requests.dto.js';
import { LocationOptionResponseDto, LocationResponseDto } from './dto/location-responses.dto.js';

@ApiTags('locations')
@ApiBearerAuth()
@Controller('locations')
export class LocationsController {
  constructor(
    private readonly createLocation: CreateLocationUseCase,
    private readonly listLocations: ListLocationsUseCase,
    private readonly listActiveLocations: ListActiveLocationsUseCase,
    private readonly getLocation: GetLocationUseCase,
    private readonly updateLocation: UpdateLocationUseCase,
    private readonly changeLocationStatus: ChangeLocationStatusUseCase,
  ) {}

  @Roles('ADMIN')
  @Post()
  @HttpCode(201)
  @ApiOperation({ summary: 'HU-3.1 Crear una sede de mi empresa' })
  @ApiEnvelopeResponse(201, LocationResponseDto, 'Sede creada')
  @ApiResponse({ status: 400, description: 'Datos inválidos', type: ApiErrorResponseDto })
  @ApiResponse({ status: 401, description: 'No autenticado', type: ApiErrorResponseDto })
  @ApiResponse({ status: 403, description: 'Rol no permitido', type: ApiErrorResponseDto })
  @ApiResponse({
    status: 409,
    description: 'LOCATION_NAME_TAKEN o LOCATION_COST_CENTER_TAKEN',
    type: ApiErrorResponseDto,
  })
  async create(
    @CurrentActor() actor: Actor,
    @Body() dto: CreateLocationRequestDto,
    @Ip() ip: string,
  ): Promise<LocationResponseDto> {
    return LocationResponseDto.from(await this.createLocation.execute(actor, dto, ip || null));
  }

  @Roles('ADMIN')
  @Get()
  @ApiOperation({ summary: 'HU-3.1 Listar las sedes de mi empresa (activas e inactivas)' })
  @ApiPaginatedResponse(200, LocationResponseDto, 'Página de sedes ordenadas por nombre')
  @ApiResponse({ status: 400, description: 'Query inválida', type: ApiErrorResponseDto })
  @ApiResponse({ status: 401, description: 'No autenticado', type: ApiErrorResponseDto })
  @ApiResponse({ status: 403, description: 'Rol no permitido', type: ApiErrorResponseDto })
  async list(
    @CurrentActor() actor: Actor,
    @Query() query: ListLocationsQueryDto,
  ): Promise<Paginated<LocationResponseDto>> {
    const { items, total } = await this.listLocations.execute(actor, query);
    return new Paginated(
      items.map((l) => LocationResponseDto.from(l)),
      {
        page: query.page,
        pageSize: query.pageSize,
        total,
      },
    );
  }

  // 'active' va ANTES de ':id': Nest prueba las rutas en orden y, si no, tomaría "active" como un id.
  @Roles('ADMIN', 'EMPLOYEE')
  @Get('active')
  @ApiOperation({
    summary: 'HU-3.1 Sedes activas de mi empresa para formularios (id, name, costCenterCode)',
  })
  @ApiPaginatedResponse(200, LocationOptionResponseDto, 'Página de sedes activas')
  @ApiResponse({ status: 400, description: 'Query inválida', type: ApiErrorResponseDto })
  @ApiResponse({ status: 401, description: 'No autenticado', type: ApiErrorResponseDto })
  @ApiResponse({ status: 403, description: 'Rol no permitido', type: ApiErrorResponseDto })
  async listActive(
    @CurrentActor() actor: Actor,
    @Query() query: PaginationQueryDto,
  ): Promise<Paginated<LocationOptionResponseDto>> {
    const { items, total } = await this.listActiveLocations.execute(actor, query);
    return new Paginated(
      items.map((l) => LocationOptionResponseDto.from(l)),
      {
        page: query.page,
        pageSize: query.pageSize,
        total,
      },
    );
  }

  @Roles('ADMIN')
  @Get(':id')
  @ApiOperation({ summary: 'HU-3.1 Detalle de una sede de mi empresa' })
  @ApiEnvelopeResponse(200, LocationResponseDto, 'Sede')
  @ApiResponse({ status: 401, description: 'No autenticado', type: ApiErrorResponseDto })
  @ApiResponse({ status: 403, description: 'Rol no permitido', type: ApiErrorResponseDto })
  @ApiResponse({
    status: 404,
    description: 'No existe o es de otra empresa',
    type: ApiErrorResponseDto,
  })
  async detail(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
  ): Promise<LocationResponseDto> {
    return LocationResponseDto.from(await this.getLocation.execute(actor, id));
  }

  @Roles('ADMIN')
  @Patch(':id')
  @ApiOperation({ summary: 'HU-3.1 Editar nombre y/o código de centro de costos' })
  @ApiEnvelopeResponse(200, LocationResponseDto, 'Sede actualizada')
  @ApiResponse({
    status: 400,
    description: 'Datos inválidos o cuerpo vacío',
    type: ApiErrorResponseDto,
  })
  @ApiResponse({ status: 401, description: 'No autenticado', type: ApiErrorResponseDto })
  @ApiResponse({ status: 403, description: 'Rol no permitido', type: ApiErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Sede no encontrada', type: ApiErrorResponseDto })
  @ApiResponse({
    status: 409,
    description: 'LOCATION_NAME_TAKEN o LOCATION_COST_CENTER_TAKEN',
    type: ApiErrorResponseDto,
  })
  async update(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: UpdateLocationRequestDto,
    @Ip() ip: string,
  ): Promise<LocationResponseDto> {
    return LocationResponseDto.from(await this.updateLocation.execute(actor, id, dto, ip || null));
  }

  @Roles('ADMIN')
  @Patch(':id/status')
  @ApiOperation({ summary: 'HU-3.1 Activar o desactivar una sede (no se borra)' })
  @ApiEnvelopeResponse(200, LocationResponseDto, 'Sede con su nuevo estado')
  @ApiResponse({ status: 400, description: 'Datos inválidos', type: ApiErrorResponseDto })
  @ApiResponse({ status: 401, description: 'No autenticado', type: ApiErrorResponseDto })
  @ApiResponse({ status: 403, description: 'Rol no permitido', type: ApiErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Sede no encontrada', type: ApiErrorResponseDto })
  @ApiResponse({
    status: 409,
    description: 'LAST_ACTIVE_LOCATION: no se puede desactivar la última sede activa',
    type: ApiErrorResponseDto,
  })
  async changeStatus(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: ChangeLocationStatusRequestDto,
    @Ip() ip: string,
  ): Promise<LocationResponseDto> {
    return LocationResponseDto.from(
      await this.changeLocationStatus.execute(actor, id, dto.isActive, ip || null),
    );
  }
}
