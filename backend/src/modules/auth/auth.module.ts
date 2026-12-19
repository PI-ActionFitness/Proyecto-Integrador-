import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AuthTokens } from './application/auth-tokens.js';
import { AuthenticateAccessTokenUseCase } from './application/authenticate-access-token.use-case.js';
import { CompleteMfaLoginUseCase } from './application/complete-mfa-login.use-case.js';
import { ConfirmTotpEnrollmentUseCase } from './application/confirm-totp-enrollment.use-case.js';
import { GetCurrentUserUseCase } from './application/get-current-user.use-case.js';
import { LoginUseCase } from './application/login.use-case.js';
import { LogoutAllUseCase } from './application/logout-all.use-case.js';
import { LogoutUseCase } from './application/logout.use-case.js';
import { OpaqueTokens } from './application/opaque-tokens.js';
import { RefreshSessionUseCase } from './application/refresh-session.use-case.js';
import { RegenerateRecoveryCodesUseCase } from './application/regenerate-recovery-codes.use-case.js';
import { ResetAdminTwoFactorUseCase } from './application/reset-admin-two-factor.use-case.js';
import { ResetOwnTwoFactorUseCase } from './application/reset-own-two-factor.use-case.js';
import { SessionIssuer } from './application/session-issuer.service.js';
import { StartTotpEnrollmentUseCase } from './application/start-totp-enrollment.use-case.js';
import { Totp } from './application/totp.js';
import { TotpChecker } from './application/totp-checker.service.js';
import { TotpSecretCipher } from './application/totp-secret-cipher.js';
import { AuthAuditLog } from './domain/auth-audit-log.js';
import { AuthUserRepository } from './domain/auth-user.repository.js';
import { LoginAttemptsRepository } from './domain/login-attempts.repository.js';
import { RefreshTokenRepository } from './domain/refresh-token.repository.js';
import { AesGcmTotpSecretCipher } from './infrastructure/aes-gcm-totp-secret-cipher.js';
import { JwtAuthTokens } from './infrastructure/jwt-auth-tokens.js';
import { NodeOpaqueTokens } from './infrastructure/node-opaque-tokens.js';
import { OtplibTotp } from './infrastructure/otplib-totp.js';
import { PrismaAuthAuditLog } from './infrastructure/prisma-auth-audit-log.js';
import { PrismaAuthUserRepository } from './infrastructure/prisma-auth-user.repository.js';
import { PrismaLoginAttemptsRepository } from './infrastructure/prisma-login-attempts.repository.js';
import { PrismaRefreshTokenRepository } from './infrastructure/prisma-refresh-token.repository.js';
import { AuthController } from './presentation/auth.controller.js';
import { JwtAuthGuard } from './presentation/guards/jwt-auth.guard.js';
import { RolesGuard } from './presentation/guards/roles.guard.js';
import { TwoFactorController } from './presentation/two-factor.controller.js';

/** No exporta nada: los demás módulos solo usan los decoradores de common/presentation y `Actor`. */
@Module({
  controllers: [AuthController, TwoFactorController],
  providers: [
    LoginUseCase,
    CompleteMfaLoginUseCase,
    StartTotpEnrollmentUseCase,
    ConfirmTotpEnrollmentUseCase,
    RefreshSessionUseCase,
    LogoutUseCase,
    LogoutAllUseCase,
    GetCurrentUserUseCase,
    RegenerateRecoveryCodesUseCase,
    ResetOwnTwoFactorUseCase,
    ResetAdminTwoFactorUseCase,
    AuthenticateAccessTokenUseCase,
    SessionIssuer,
    TotpChecker,
    { provide: AuthUserRepository, useClass: PrismaAuthUserRepository },
    { provide: RefreshTokenRepository, useClass: PrismaRefreshTokenRepository },
    { provide: LoginAttemptsRepository, useClass: PrismaLoginAttemptsRepository },
    { provide: AuthAuditLog, useClass: PrismaAuthAuditLog },
    { provide: Totp, useClass: OtplibTotp },
    { provide: TotpSecretCipher, useClass: AesGcmTotpSecretCipher },
    { provide: OpaqueTokens, useClass: NodeOpaqueTokens },
    {
      provide: AuthTokens,
      inject: [ConfigService],
      useFactory: (config: ConfigService): AuthTokens =>
        new JwtAuthTokens(
          config.getOrThrow<string>('JWT_ACCESS_SECRET'),
          config.getOrThrow<string>('JWT_MFA_SECRET'),
        ),
    },
    // Orden: primero autenticar (JwtAuthGuard) y después autorizar por rol (RolesGuard).
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AuthModule {}
