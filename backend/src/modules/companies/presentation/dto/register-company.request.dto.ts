import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  COST_CENTER_CODE_PATTERN,
  LOCATION_NAME_MAX_LENGTH,
  LOCATION_NAME_MIN_LENGTH,
} from '../../../../common/domain/location-policy.js';
import {
  PASSWORD_MAX_BYTES,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_PATTERN,
} from '../../../../common/domain/password-policy.js';
import {
  IsDefined,
  IsEmail,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  Validate,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
  ValidateNested,
} from 'class-validator';
import { TAX_REGIMES, type TaxRegime } from '../../domain/tax-regime.js';

/** bcrypt solo usa los primeros 72 bytes: se limita por bytes, no por caracteres. */
@ValidatorConstraint({ name: 'maxBytes72' })
class MaxBytes72 implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return typeof value === 'string' && Buffer.byteLength(value, 'utf8') <= PASSWORD_MAX_BYTES;
  }
}

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class CompanyDataDto {
  @ApiProperty({ example: 'Gimnasio Ejemplo S.A.S.', description: 'Razón social' })
  @Transform(trim)
  @IsString({ message: 'La razón social es obligatoria' })
  @Length(2, 150, { message: 'La razón social debe tener entre 2 y 150 caracteres' })
  name!: string;

  @ApiProperty({ example: '900.123.456-8', description: 'NIT con dígito de verificación' })
  @Transform(trim)
  @IsString({ message: 'El NIT es obligatorio' })
  @Matches(/^[0-9.\s]+-\s*[0-9]$/, { message: 'El NIT debe tener el formato 900123456-8' })
  nit!: string;

  @ApiPropertyOptional({ example: 'Calle 10 # 20-30' })
  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'La dirección no es válida' })
  @Length(1, 200, { message: 'La dirección debe tener entre 1 y 200 caracteres' })
  address?: string;

  @ApiPropertyOptional({ example: 'Barranquilla' })
  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'La ciudad no es válida' })
  @Length(1, 100, { message: 'La ciudad debe tener entre 1 y 100 caracteres' })
  city?: string;

  @ApiPropertyOptional({ example: '+573001234567' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/\s/g, '') : value,
  )
  @Matches(/^\+?[0-9]{7,15}$/, { message: 'El teléfono no es válido' })
  phone?: string;

  @ApiPropertyOptional({ enum: TAX_REGIMES })
  @IsOptional()
  @IsIn(TAX_REGIMES, { message: 'El régimen tributario no es válido' })
  taxRegime?: TaxRegime;
}

export class AdminDataDto {
  @ApiProperty({ example: 'dueno@ejemplo.co' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'El correo del administrador no es válido' })
  @MaxLength(254, { message: 'El correo del administrador es demasiado largo' })
  email!: string;

  @ApiProperty({
    description: '10 a 64 caracteres y máximo 72 bytes (UTF-8), con mayúscula, minúscula y número',
  })
  @IsString({ message: 'La contraseña es obligatoria' })
  @Length(PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH, {
    message: `La contraseña debe tener entre ${PASSWORD_MIN_LENGTH} y ${PASSWORD_MAX_LENGTH} caracteres`,
  })
  @Validate(MaxBytes72, { message: 'La contraseña no puede superar 72 bytes' })
  @Matches(PASSWORD_PATTERN, {
    message: 'La contraseña debe incluir mayúscula, minúscula y número',
  })
  password!: string;
}

export class LocationDataDto {
  @ApiProperty({ example: 'Sede Norte' })
  @Transform(trim)
  @IsString({ message: 'El nombre de la sede es obligatorio' })
  @Length(LOCATION_NAME_MIN_LENGTH, LOCATION_NAME_MAX_LENGTH, {
    message: `El nombre de la sede debe tener entre ${LOCATION_NAME_MIN_LENGTH} y ${LOCATION_NAME_MAX_LENGTH} caracteres`,
  })
  name!: string;

  @ApiProperty({ example: '001' })
  @Transform(trim)
  @IsString({ message: 'El código de centro de costos es obligatorio' })
  @Matches(COST_CENTER_CODE_PATTERN, { message: 'El código de centro de costos no es válido' })
  costCenterCode!: string;
}

export class RegisterCompanyRequestDto {
  @ApiProperty({ type: CompanyDataDto })
  @IsDefined({ message: 'Los datos de la empresa son obligatorios' })
  @IsObject({ message: 'Los datos de la empresa deben ser un objeto' })
  @ValidateNested()
  @Type(() => CompanyDataDto)
  company!: CompanyDataDto;

  @ApiProperty({ type: AdminDataDto })
  @IsDefined({ message: 'Los datos del administrador son obligatorios' })
  @IsObject({ message: 'Los datos del administrador deben ser un objeto' })
  @ValidateNested()
  @Type(() => AdminDataDto)
  admin!: AdminDataDto;

  @ApiProperty({ type: LocationDataDto })
  @IsDefined({ message: 'Los datos de la sede son obligatorios' })
  @IsObject({ message: 'Los datos de la sede deben ser un objeto' })
  @ValidateNested()
  @Type(() => LocationDataDto)
  location!: LocationDataDto;
}
