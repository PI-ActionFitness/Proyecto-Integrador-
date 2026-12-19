import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiProperty, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../../../common/presentation/public.decorator.js';
import {
  ApiEnvelopeResponse,
  ApiErrorResponseDto,
} from '../../../common/presentation/api-envelope.js';
import { DatabaseHealth } from '../application/database-health.port.js';

export class HealthResponseDto {
  @ApiProperty({ type: String, example: 'ok' }) status!: 'ok';
  @ApiProperty({ type: String, example: 'up' }) database!: 'up';
}

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly db: DatabaseHealth) {}

  @Public()
  @Get()
  @SkipThrottle()
  @ApiOperation({ summary: 'Fundación HU-01: estado del servicio y de la base de datos' })
  @ApiEnvelopeResponse(200, HealthResponseDto, 'Servicio y base de datos operativos')
  @ApiResponse({
    status: 503,
    description: 'Base de datos no disponible',
    type: ApiErrorResponseDto,
  })
  async check(): Promise<HealthResponseDto> {
    if (!(await this.db.isUp())) {
      throw new ServiceUnavailableException('Base de datos no disponible');
    }
    return { status: 'ok', database: 'up' };
  }
}
