import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsJWT,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  Validate,
  ValidatorConstraint,
  type ValidationArguments,
  type ValidatorConstraintInterface,
} from 'class-validator';
import { RECOVERY_CODE_INPUT_PATTERN } from '../../domain/recovery-code.js';

const TOTP_PATTERN = /^\d{6}$/;
const TOTP_MESSAGE = 'El código de verificación debe tener 6 dígitos';

const lowerTrim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class LoginRequestDto {
  @ApiProperty({ example: 'dueno@ejemplo.co' })
  @Transform(lowerTrim)
  @IsEmail({}, { message: 'El correo no es válido' })
  @MaxLength(254, { message: 'El correo es demasiado largo' })
  email!: string;

  // Sin política de contraseña aquí: no se revela nada sobre las reglas en el login.
  @ApiProperty()
  @IsString({ message: 'La contraseña es obligatoria' })
  @Length(1, 128, { message: 'La contraseña no es válida' })
  password!: string;
}

/** Exige exactamente uno de totpCode / recoveryCode. */
@ValidatorConstraint({ name: 'exactlyOneCode' })
class ExactlyOneCode implements ValidatorConstraintInterface {
  validate(_value: unknown, args: ValidationArguments): boolean {
    const o = args.object as { totpCode?: unknown; recoveryCode?: unknown };
    return (o.totpCode !== undefined) !== (o.recoveryCode !== undefined);
  }
}

export class CompleteMfaLoginRequestDto {
  @ApiProperty({ description: 'challengeToken devuelto por POST /auth/login (5 min)' })
  @IsJWT({ message: 'El token de verificación no es válido' })
  @Validate(ExactlyOneCode, {
    message: 'Envía un código de la app o un código de recuperación',
  })
  challengeToken!: string;

  @ApiPropertyOptional({
    example: '492039',
    description: 'Código de 6 dígitos de Google Authenticator',
  })
  @IsOptional()
  @IsString({ message: TOTP_MESSAGE })
  @Matches(TOTP_PATTERN, { message: TOTP_MESSAGE })
  totpCode?: string;

  @ApiPropertyOptional({ example: 'K7QF-3MZD-7TRA-PL2X' })
  @IsOptional()
  @IsString({ message: 'El código de recuperación no es válido' })
  @Matches(RECOVERY_CODE_INPUT_PATTERN, { message: 'El código de recuperación no es válido' })
  recoveryCode?: string;
}

export class EnrollmentTokenRequestDto {
  @ApiProperty({ description: 'enrollmentToken devuelto por POST /auth/login (10 min)' })
  @IsJWT({ message: 'El token de enrolamiento no es válido' })
  enrollmentToken!: string;
}

export class VerifySetupRequestDto extends EnrollmentTokenRequestDto {
  @ApiProperty({ example: '492039' })
  @IsString({ message: TOTP_MESSAGE })
  @Matches(TOTP_PATTERN, { message: TOTP_MESSAGE })
  totpCode!: string;
}

export class TotpCodeRequestDto {
  @ApiProperty({
    example: '492039',
    description: 'Código actual del SUPER_ADMIN que ejecuta la acción',
  })
  @IsString({ message: TOTP_MESSAGE })
  @Matches(TOTP_PATTERN, { message: TOTP_MESSAGE })
  totpCode!: string;
}

export class StepUpRequestDto extends TotpCodeRequestDto {
  @ApiProperty()
  @IsString({ message: 'La contraseña es obligatoria' })
  @Length(1, 128, { message: 'La contraseña no es válida' })
  password!: string;
}
