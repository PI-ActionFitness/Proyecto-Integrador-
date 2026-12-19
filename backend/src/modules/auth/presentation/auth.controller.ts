import { Body, Controller, Get, Headers, HttpCode, Ip, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBearerAuth,
  ApiExtraModels,
  ApiOperation,
  ApiResponse,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type { Actor } from '../../../common/application/actor.js';
import {
  ApiEnvelopeResponse,
  ApiErrorResponseDto,
} from '../../../common/presentation/api-envelope.js';
import { CurrentActor } from '../../../common/presentation/current-actor.decorator.js';
import { Public } from '../../../common/presentation/public.decorator.js';
import { CompleteMfaLoginUseCase } from '../application/complete-mfa-login.use-case.js';
import { GetCurrentUserUseCase } from '../application/get-current-user.use-case.js';
import { LoginUseCase } from '../application/login.use-case.js';
import { LogoutAllUseCase } from '../application/logout-all.use-case.js';
import { LogoutUseCase } from '../application/logout.use-case.js';
import { RefreshSessionUseCase } from '../application/refresh-session.use-case.js';
import type { RequestContext } from '../application/session-issuer.service.js';
import { InvalidSessionError } from '../domain/auth-errors.js';
import { CompleteMfaLoginRequestDto, LoginRequestDto } from './dto/requests.dto.js';
import {
  EnrollmentRequiredResponseDto,
  MeResponseDto,
  MfaRequiredResponseDto,
  OkResponseDto,
  SessionResponseDto,
} from './dto/responses.dto.js';
import {
  assertAllowedOrigin,
  clearRefreshCookie,
  readRefreshCookie,
  type RefreshCookieConfig,
  refreshCookieConfig,
  setRefreshCookie,
} from './refresh-cookie.js';

/** Contexto de la petición: IP (respeta TRUST_PROXY) y user-agent recortado. */
export function requestContext(ip: string, userAgent: string | undefined): RequestContext {
  return { ip: ip || 'unknown', userAgent: userAgent ? userAgent.slice(0, 255) : null };
}

// Ráfagas antes de bcrypt: primera línea en memoria; el bloqueo real vive en BD (ADR-003).
const AUTH_THROTTLE = { default: { limit: 20, ttl: 60_000 } };

@ApiTags('auth')
@Controller('auth')
@ApiExtraModels(SessionResponseDto, MfaRequiredResponseDto, EnrollmentRequiredResponseDto)
export class AuthController {
  private readonly cookie: RefreshCookieConfig;
  private readonly corsOrigins: string[];

  constructor(
    config: ConfigService,
    private readonly login: LoginUseCase,
    private readonly completeMfaLogin: CompleteMfaLoginUseCase,
    private readonly refresh: RefreshSessionUseCase,
    private readonly logoutUseCase: LogoutUseCase,
    private readonly logoutAll: LogoutAllUseCase,
    private readonly getCurrentUser: GetCurrentUserUseCase,
  ) {
    this.cookie = refreshCookieConfig(config);
    this.corsOrigins = config
      .getOrThrow<string>('CORS_ORIGINS')
      .split(',')
      .map((o) => o.trim());
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @Throttle(AUTH_THROTTLE)
  @ApiOperation({
    summary: 'HU-2.2 Login con correo y contraseña',
    description:
      'EMPLOYEE: sesión directa (cookie de refresh). ADMIN/SUPER_ADMIN con 2FA: `mfaRequired` + `challengeToken` (5 min) para POST /auth/login/2fa. Sin 2FA: `mfaEnrollmentRequired` + `enrollmentToken` (10 min).',
  })
  @ApiResponse({
    status: 200,
    description: 'Sesión, desafío 2FA o enrolamiento 2FA',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        data: {
          oneOf: [
            { $ref: getSchemaPath(SessionResponseDto) },
            { $ref: getSchemaPath(MfaRequiredResponseDto) },
            { $ref: getSchemaPath(EnrollmentRequiredResponseDto) },
          ],
        },
        error: { type: 'string', nullable: true, example: null },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Datos inválidos', type: ApiErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Credenciales inválidas', type: ApiErrorResponseDto })
  @ApiResponse({
    status: 429,
    description: 'Demasiados intentos (cabecera Retry-After)',
    type: ApiErrorResponseDto,
  })
  async loginWithPassword(
    @Body() dto: LoginRequestDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponseDto | MfaRequiredResponseDto | EnrollmentRequiredResponseDto> {
    const result = await this.login.execute({
      email: dto.email,
      password: dto.password,
      ...requestContext(ip, userAgent),
    });
    if (result.kind === 'MFA_REQUIRED') return MfaRequiredResponseDto.from(result.challengeToken);
    if (result.kind === 'ENROLLMENT_REQUIRED') {
      return EnrollmentRequiredResponseDto.from(result.enrollmentToken);
    }
    setRefreshCookie(
      res,
      result.session.refreshToken,
      result.session.refreshExpiresAt,
      this.cookie,
    );
    return SessionResponseDto.from(result.session);
  }

  @Public()
  @Post('login/2fa')
  @HttpCode(200)
  @Throttle(AUTH_THROTTLE)
  @ApiOperation({
    summary: 'HU-2.2 Segundo paso del login: código de Google Authenticator o de recuperación',
  })
  @ApiEnvelopeResponse(200, SessionResponseDto, 'Sesión iniciada (cookie de refresh)')
  @ApiResponse({ status: 400, description: 'Datos inválidos', type: ApiErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Código o desafío inválido', type: ApiErrorResponseDto })
  @ApiResponse({ status: 429, description: 'Demasiados intentos', type: ApiErrorResponseDto })
  async loginSecondStep(
    @Body() dto: CompleteMfaLoginRequestDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponseDto> {
    const session = await this.completeMfaLogin.execute({
      challengeToken: dto.challengeToken,
      totpCode: dto.totpCode,
      recoveryCode: dto.recoveryCode,
      ...requestContext(ip, userAgent),
    });
    setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt, this.cookie);
    return SessionResponseDto.from(session);
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  @Throttle(AUTH_THROTTLE)
  @ApiOperation({
    summary: 'HU-2.2 Rota el refresh token (cookie) y entrega un access nuevo',
    description:
      'Usa credentials: include. Reusar un refresh ya rotado cierra todas las sesiones del usuario.',
  })
  @ApiEnvelopeResponse(200, SessionResponseDto, 'Sesión renovada (cookie rotada)')
  @ApiResponse({
    status: 401,
    description: 'Sesión inválida o expirada',
    type: ApiErrorResponseDto,
  })
  @ApiResponse({ status: 403, description: 'Origen no permitido', type: ApiErrorResponseDto })
  async refreshSession(
    @Req() req: Request,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponseDto> {
    assertAllowedOrigin(req, this.corsOrigins);
    const token = readRefreshCookie(req);
    try {
      if (!token) throw new InvalidSessionError();
      const session = await this.refresh.execute({
        refreshToken: token,
        ...requestContext(ip, userAgent),
      });
      setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt, this.cookie);
      return SessionResponseDto.from(session);
    } catch (error) {
      clearRefreshCookie(res, this.cookie);
      throw error;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(200)
  @Throttle(AUTH_THROTTLE)
  @ApiOperation({ summary: 'HU-2.2 Cierra la sesión del navegador (revoca el refresh actual)' })
  @ApiEnvelopeResponse(200, OkResponseDto, 'Sesión cerrada (idempotente)')
  @ApiResponse({ status: 403, description: 'Origen no permitido', type: ApiErrorResponseDto })
  async logoutSession(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<OkResponseDto> {
    assertAllowedOrigin(req, this.corsOrigins);
    await this.logoutUseCase.execute(readRefreshCookie(req));
    clearRefreshCookie(res, this.cookie);
    return { ok: true };
  }

  @Post('logout-all')
  @HttpCode(200)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'HU-2.2 Cierra todas las sesiones del usuario (revoca access y refresh)',
  })
  @ApiEnvelopeResponse(200, OkResponseDto, 'Todas las sesiones cerradas')
  @ApiResponse({ status: 401, description: 'No autenticado', type: ApiErrorResponseDto })
  async logoutEverywhere(
    @CurrentActor() actor: Actor,
    @Ip() ip: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<OkResponseDto> {
    await this.logoutAll.execute(actor, ip || 'unknown');
    clearRefreshCookie(res, this.cookie);
    return { ok: true };
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'HU-2.2 Usuario autenticado (rol, empresa, estado del 2FA)' })
  @ApiEnvelopeResponse(200, MeResponseDto, 'Usuario actual')
  @ApiResponse({ status: 401, description: 'No autenticado', type: ApiErrorResponseDto })
  async me(@CurrentActor() actor: Actor): Promise<MeResponseDto> {
    return MeResponseDto.from(await this.getCurrentUser.execute(actor));
  }
}
