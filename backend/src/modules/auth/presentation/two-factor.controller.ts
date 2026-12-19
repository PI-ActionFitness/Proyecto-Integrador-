import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Ip,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import type { Actor } from '../../../common/application/actor.js';
import {
  ApiEnvelopeResponse,
  ApiErrorResponseDto,
} from '../../../common/presentation/api-envelope.js';
import { CurrentActor } from '../../../common/presentation/current-actor.decorator.js';
import { Public } from '../../../common/presentation/public.decorator.js';
import { Roles } from '../../../common/presentation/roles.decorator.js';
import { ConfirmTotpEnrollmentUseCase } from '../application/confirm-totp-enrollment.use-case.js';
import { RegenerateRecoveryCodesUseCase } from '../application/regenerate-recovery-codes.use-case.js';
import { ResetAdminTwoFactorUseCase } from '../application/reset-admin-two-factor.use-case.js';
import { ResetOwnTwoFactorUseCase } from '../application/reset-own-two-factor.use-case.js';
import { StartTotpEnrollmentUseCase } from '../application/start-totp-enrollment.use-case.js';
import { requestContext } from './auth.controller.js';
import {
  EnrollmentTokenRequestDto,
  StepUpRequestDto,
  TotpCodeRequestDto,
  VerifySetupRequestDto,
} from './dto/requests.dto.js';
import {
  OkResponseDto,
  RecoveryCodesResponseDto,
  TotpSetupResponseDto,
  VerifySetupResponseDto,
} from './dto/responses.dto.js';
import {
  clearRefreshCookie,
  type RefreshCookieConfig,
  refreshCookieConfig,
  setRefreshCookie,
} from './refresh-cookie.js';

const AUTH_THROTTLE = { default: { limit: 20, ttl: 60_000 } };

@ApiTags('auth')
@Controller('auth')
export class TwoFactorController {
  private readonly cookie: RefreshCookieConfig;

  constructor(
    config: ConfigService,
    private readonly startEnrollment: StartTotpEnrollmentUseCase,
    private readonly confirmEnrollment: ConfirmTotpEnrollmentUseCase,
    private readonly regenerateCodes: RegenerateRecoveryCodesUseCase,
    private readonly resetOwn: ResetOwnTwoFactorUseCase,
    private readonly resetAdmin: ResetAdminTwoFactorUseCase,
  ) {
    this.cookie = refreshCookieConfig(config);
  }

  @Public()
  @Post('2fa/setup')
  @HttpCode(200)
  @Throttle(AUTH_THROTTLE)
  @ApiOperation({
    summary: 'HU-2.2 Genera el secreto TOTP (QR) con el enrollmentToken',
    description:
      'Llamarlo de nuevo antes de confirmar reemplaza el secreto pendiente. El backend no genera la imagen del QR.',
  })
  @ApiEnvelopeResponse(200, TotpSetupResponseDto, 'Datos para el QR y la clave manual')
  @ApiResponse({ status: 401, description: 'Token inválido o expirado', type: ApiErrorResponseDto })
  @ApiResponse({ status: 409, description: '2FA ya activo', type: ApiErrorResponseDto })
  @ApiResponse({ status: 429, description: 'Demasiados intentos', type: ApiErrorResponseDto })
  async setup(
    @Body() dto: EnrollmentTokenRequestDto,
    @Ip() ip: string,
  ): Promise<TotpSetupResponseDto> {
    const result = await this.startEnrollment.execute({
      enrollmentToken: dto.enrollmentToken,
      ip: ip || 'unknown',
    });
    return TotpSetupResponseDto.from(result);
  }

  @Public()
  @Post('2fa/verify-setup')
  @HttpCode(200)
  @Throttle(AUTH_THROTTLE)
  @ApiOperation({
    summary:
      'HU-2.2 Activa el 2FA con el primer código; inicia sesión y entrega los códigos de recuperación',
    description: 'Los códigos de recuperación se muestran UNA sola vez.',
  })
  @ApiEnvelopeResponse(
    200,
    VerifySetupResponseDto,
    'Sesión iniciada (cookie) y códigos de recuperación',
  )
  @ApiResponse({
    status: 400,
    description: 'Datos inválidos o falta generar el QR',
    type: ApiErrorResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Código o token inválido', type: ApiErrorResponseDto })
  @ApiResponse({ status: 409, description: '2FA ya activo', type: ApiErrorResponseDto })
  @ApiResponse({ status: 429, description: 'Demasiados intentos', type: ApiErrorResponseDto })
  async verifySetup(
    @Body() dto: VerifySetupRequestDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<VerifySetupResponseDto> {
    const { session, recoveryCodes } = await this.confirmEnrollment.execute({
      enrollmentToken: dto.enrollmentToken,
      totpCode: dto.totpCode,
      ...requestContext(ip, userAgent),
    });
    setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt, this.cookie);
    return VerifySetupResponseDto.fromSession(session, recoveryCodes);
  }

  @Post('2fa/recovery-codes')
  @HttpCode(200)
  @Roles('ADMIN', 'SUPER_ADMIN')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'HU-2.2 Regenera los 10 códigos de recuperación (contraseña + código TOTP)',
  })
  @ApiEnvelopeResponse(
    200,
    RecoveryCodesResponseDto,
    'Códigos nuevos (los anteriores dejan de valer)',
  )
  @ApiResponse({
    status: 400,
    description: 'Contraseña o código inválidos',
    type: ApiErrorResponseDto,
  })
  @ApiResponse({ status: 403, description: 'Rol insuficiente', type: ApiErrorResponseDto })
  @ApiResponse({ status: 429, description: 'Demasiados intentos', type: ApiErrorResponseDto })
  async recoveryCodes(
    @CurrentActor() actor: Actor,
    @Body() dto: StepUpRequestDto,
    @Ip() ip: string,
  ): Promise<RecoveryCodesResponseDto> {
    const recoveryCodes = await this.regenerateCodes.execute(
      actor,
      { password: dto.password, totpCode: dto.totpCode },
      ip || 'unknown',
    );
    return { recoveryCodes };
  }

  @Post('2fa/reset')
  @HttpCode(200)
  @Roles('ADMIN', 'SUPER_ADMIN')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'HU-2.2 Quita el 2FA propio (contraseña + código TOTP); revoca todas las sesiones',
    description: 'El siguiente login vuelve al flujo de enrolamiento.',
  })
  @ApiEnvelopeResponse(200, OkResponseDto, '2FA reiniciado')
  @ApiResponse({
    status: 400,
    description: 'Contraseña o código inválidos',
    type: ApiErrorResponseDto,
  })
  @ApiResponse({ status: 403, description: 'Rol insuficiente', type: ApiErrorResponseDto })
  @ApiResponse({ status: 429, description: 'Demasiados intentos', type: ApiErrorResponseDto })
  async reset(
    @CurrentActor() actor: Actor,
    @Body() dto: StepUpRequestDto,
    @Ip() ip: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<OkResponseDto> {
    await this.resetOwn.execute(
      actor,
      { password: dto.password, totpCode: dto.totpCode },
      ip || 'unknown',
    );
    clearRefreshCookie(res, this.cookie);
    return { ok: true };
  }

  @Post('users/:userId/2fa/reset')
  @HttpCode(200)
  @Roles('SUPER_ADMIN')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'HU-2.2 SUPER_ADMIN resetea el 2FA de un ADMIN (exige su propio código TOTP)',
  })
  @ApiEnvelopeResponse(200, OkResponseDto, '2FA del ADMIN reiniciado')
  @ApiResponse({ status: 400, description: 'Código inválido', type: ApiErrorResponseDto })
  @ApiResponse({ status: 403, description: 'Solo SUPER_ADMIN', type: ApiErrorResponseDto })
  @ApiResponse({
    status: 404,
    description: 'Usuario no encontrado o no es ADMIN',
    type: ApiErrorResponseDto,
  })
  @ApiResponse({ status: 429, description: 'Demasiados intentos', type: ApiErrorResponseDto })
  async resetAdminTwoFactor(
    @CurrentActor() actor: Actor,
    @Param('userId', new ParseUUIDPipe()) userId: string,
    @Body() dto: TotpCodeRequestDto,
    @Ip() ip: string,
  ): Promise<OkResponseDto> {
    await this.resetAdmin.execute(
      actor,
      { targetUserId: userId, totpCode: dto.totpCode },
      ip || 'unknown',
    );
    return { ok: true };
  }
}
