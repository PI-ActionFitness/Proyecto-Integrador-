import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  COST_CENTER_CODE_PATTERN,
  LOCATION_NAME_MAX_LENGTH,
  LOCATION_NAME_MIN_LENGTH,
} from '../../../../common/domain/location-policy.js';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const NAME_MESSAGE = `El nombre de la sede debe tener entre ${LOCATION_NAME_MIN_LENGTH} y ${LOCATION_NAME_MAX_LENGTH} caracteres`;
const CODE_MESSAGE =
  'El código de centro de costos debe tener de 1 a 20 letras, números, guiones o guion bajo';

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export class CreateLocationRequestDto {
  @ApiProperty({ example: 'Sede Norte', minLength: 2, maxLength: 80 })
  @Transform(trim)
  @IsString({ message: NAME_MESSAGE })
  @Length(LOCATION_NAME_MIN_LENGTH, LOCATION_NAME_MAX_LENGTH, { message: NAME_MESSAGE })
  name!: string;

  @ApiProperty({ example: '075', description: '1 a 20 caracteres: letras, números, - y _' })
  @Transform(trim)
  @IsString({ message: CODE_MESSAGE })
  @Matches(COST_CENTER_CODE_PATTERN, { message: CODE_MESSAGE })
  costCenterCode!: string;
}

export class UpdateLocationRequestDto {
  @ApiPropertyOptional({ example: 'Sede Norte', minLength: 2, maxLength: 80 })
  // @IsOptional() dejaría pasar null (daría 500); así solo se omite si el campo no viene.
  @ValidateIf((_, value) => value !== undefined)
  @Transform(trim)
  @IsString({ message: NAME_MESSAGE })
  @Length(LOCATION_NAME_MIN_LENGTH, LOCATION_NAME_MAX_LENGTH, { message: NAME_MESSAGE })
  name?: string;

  @ApiPropertyOptional({ example: '075' })
  // @IsOptional() dejaría pasar null (daría 500); así solo se omite si el campo no viene.
  @ValidateIf((_, value) => value !== undefined)
  @Transform(trim)
  @IsString({ message: CODE_MESSAGE })
  @Matches(COST_CENTER_CODE_PATTERN, { message: CODE_MESSAGE })
  costCenterCode?: string;
}

export class ChangeLocationStatusRequestDto {
  @ApiProperty({ example: false })
  @IsBoolean({ message: 'isActive debe ser true o false' })
  isActive!: boolean;
}

/** Query de GET /locations/active (sin filtro isActive). */
export class PaginationQueryDto {
  @ApiPropertyOptional({ default: DEFAULT_PAGE, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page debe ser un número entero' })
  @Min(1, { message: 'page debe ser al menos 1' })
  page: number = DEFAULT_PAGE;

  @ApiPropertyOptional({ default: DEFAULT_PAGE_SIZE, minimum: 1, maximum: MAX_PAGE_SIZE })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'pageSize debe ser un número entero' })
  @Min(1, { message: 'pageSize debe ser al menos 1' })
  @Max(MAX_PAGE_SIZE, { message: `pageSize no puede superar ${MAX_PAGE_SIZE}` })
  pageSize: number = DEFAULT_PAGE_SIZE;
}

export class ListLocationsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'true = solo activas, false = solo inactivas; sin él, todas',
  })
  @IsOptional()
  // No se usa @Type(() => Boolean): convertiría el texto 'false' en true.
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean({ message: 'isActive debe ser true o false' })
  isActive?: boolean;
}
