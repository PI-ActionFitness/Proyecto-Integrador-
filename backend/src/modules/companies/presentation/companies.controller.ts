import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../../common/presentation/public.decorator.js';
import {
  ApiEnvelopeResponse,
  ApiErrorResponseDto,
} from '../../../common/presentation/api-envelope.js';
import { RegisterCompanyUseCase } from '../application/register-company.use-case.js';
import { RegisterCompanyRequestDto } from './dto/register-company.request.dto.js';
import { RegisterCompanyResponseDto } from './dto/register-company.response.dto.js';

@ApiTags('companies')
@Controller('companies')
export class CompaniesController {
  constructor(private readonly registerCompany: RegisterCompanyUseCase) {}

  @Public()
  @Post('register')
  @HttpCode(201)
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
  @ApiOperation({
    summary: 'HU-01 Registro autónomo de empresa (crea empresa, ADMIN y sede inicial)',
    description:
      'Público, 5 solicitudes por IP cada 15 minutos. Si el NIT y el correo ya existen, prevalece el 409 del NIT.',
  })
  @ApiEnvelopeResponse(201, RegisterCompanyResponseDto, 'Empresa registrada')
  @ApiResponse({ status: 400, description: 'Datos inválidos', type: ApiErrorResponseDto })
  @ApiResponse({
    status: 409,
    description: 'NIT, correo o nombre de sede ya registrados',
    type: ApiErrorResponseDto,
  })
  @ApiResponse({ status: 413, description: 'Cuerpo demasiado grande', type: ApiErrorResponseDto })
  @ApiResponse({ status: 429, description: 'Demasiadas solicitudes', type: ApiErrorResponseDto })
  @ApiResponse({ status: 500, description: 'Error interno', type: ApiErrorResponseDto })
  async register(@Body() dto: RegisterCompanyRequestDto): Promise<RegisterCompanyResponseDto> {
    const result = await this.registerCompany.execute(dto);
    return RegisterCompanyResponseDto.from(result);
  }
}
