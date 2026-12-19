import { ApiProperty } from '@nestjs/swagger';
import { ROLES, type Role } from '../../../../common/domain/role.js';
import type { CurrentUser } from '../../application/get-current-user.use-case.js';
import type { IssuedSession } from '../../application/session-issuer.service.js';
import type { TotpSetup } from '../../application/start-totp-enrollment.use-case.js';
import { TOTP_ALGORITHM, TOTP_DIGITS, TOTP_ISSUER, TOTP_PERIOD_S } from '../../application/totp.js';
import { ENROLLMENT_TTL_S, MFA_CHALLENGE_TTL_S } from '../../domain/auth-limits.js';

/** Nunca incluye hash de contraseña, PIN, secreto TOTP ni refresh token (va en cookie). */
export class AuthUserResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() email!: string;
  @ApiProperty({ enum: ROLES }) role!: Role;
  @ApiProperty({ type: String, nullable: true, description: 'null para SUPER_ADMIN' })
  companyId!: string | null;
  @ApiProperty({ type: String, nullable: true }) employeeId!: string | null;
  @ApiProperty() twoFactorEnabled!: boolean;
}

export class SessionResponseDto {
  @ApiProperty({ type: Boolean, example: false }) mfaRequired!: false;
  @ApiProperty({ description: 'JWT de 15 min; guardar en memoria' }) accessToken!: string;
  @ApiProperty({ type: String, example: 'Bearer' }) tokenType!: 'Bearer';
  @ApiProperty({ example: 900 }) expiresIn!: number;
  @ApiProperty({ type: AuthUserResponseDto }) user!: AuthUserResponseDto;

  static from(s: IssuedSession): SessionResponseDto {
    return {
      mfaRequired: false,
      accessToken: s.accessToken,
      tokenType: 'Bearer',
      expiresIn: s.expiresIn,
      user: {
        id: s.user.id,
        email: s.user.email,
        role: s.user.role,
        companyId: s.user.companyId,
        employeeId: s.user.employeeId,
        twoFactorEnabled: s.user.twoFactorEnabled,
      },
    };
  }
}

export class MfaRequiredResponseDto {
  @ApiProperty({ type: Boolean, example: true }) mfaRequired!: true;
  @ApiProperty() challengeToken!: string;
  @ApiProperty({ example: MFA_CHALLENGE_TTL_S }) expiresIn!: number;

  static from(challengeToken: string): MfaRequiredResponseDto {
    return { mfaRequired: true, challengeToken, expiresIn: MFA_CHALLENGE_TTL_S };
  }
}

export class EnrollmentRequiredResponseDto {
  @ApiProperty({ type: Boolean, example: false }) mfaRequired!: false;
  @ApiProperty({ type: Boolean, example: true }) mfaEnrollmentRequired!: true;
  @ApiProperty() enrollmentToken!: string;
  @ApiProperty({ example: ENROLLMENT_TTL_S }) expiresIn!: number;

  static from(enrollmentToken: string): EnrollmentRequiredResponseDto {
    return {
      mfaRequired: false,
      mfaEnrollmentRequired: true,
      enrollmentToken,
      expiresIn: ENROLLMENT_TTL_S,
    };
  }
}

export class TotpSetupResponseDto {
  @ApiProperty({ description: 'otpauth:// para dibujar el QR en el cliente' }) otpauthUri!: string;
  @ApiProperty({ example: 'JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP' }) manualEntryKey!: string;
  @ApiProperty({ example: TOTP_ISSUER }) issuer!: string;
  @ApiProperty() accountName!: string;
  @ApiProperty({ example: TOTP_ALGORITHM }) algorithm!: string;
  @ApiProperty({ example: TOTP_DIGITS }) digits!: number;
  @ApiProperty({ example: TOTP_PERIOD_S }) period!: number;

  static from(s: TotpSetup): TotpSetupResponseDto {
    return {
      otpauthUri: s.otpauthUri,
      manualEntryKey: s.manualEntryKey,
      issuer: TOTP_ISSUER,
      accountName: s.accountName,
      algorithm: TOTP_ALGORITHM,
      digits: TOTP_DIGITS,
      period: TOTP_PERIOD_S,
    };
  }
}

export class VerifySetupResponseDto extends SessionResponseDto {
  @ApiProperty({ type: [String], description: '10 códigos; se muestran UNA sola vez' })
  recoveryCodes!: string[];

  static fromSession(s: IssuedSession, recoveryCodes: string[]): VerifySetupResponseDto {
    return { ...SessionResponseDto.from(s), recoveryCodes };
  }
}

export class RecoveryCodesResponseDto {
  @ApiProperty({ type: [String] }) recoveryCodes!: string[];
}

export class MeResponseDto extends AuthUserResponseDto {
  @ApiProperty() recoveryCodesRemaining!: number;

  static from(u: CurrentUser): MeResponseDto {
    return {
      id: u.id,
      email: u.email,
      role: u.role,
      companyId: u.companyId,
      employeeId: u.employeeId,
      twoFactorEnabled: u.twoFactorEnabled,
      recoveryCodesRemaining: u.recoveryCodesRemaining,
    };
  }
}

export class OkResponseDto {
  @ApiProperty({ type: Boolean, example: true }) ok!: true;
}
