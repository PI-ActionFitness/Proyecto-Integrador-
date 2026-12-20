import { ApiProperty } from '@nestjs/swagger';
import type { Location } from '../../domain/location.js';

/** Respuesta del ADMIN. No incluye companyId: el cliente ya conoce su empresa. */
export class LocationResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty({ example: 'Sede Norte' }) name!: string;
  @ApiProperty({ example: '075' }) costCenterCode!: string;
  @ApiProperty() isActive!: boolean;
  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;

  static from(l: Location): LocationResponseDto {
    return {
      id: l.id,
      name: l.name,
      costCenterCode: l.costCenterCode,
      isActive: l.isActive,
      createdAt: l.createdAt,
      updatedAt: l.updatedAt,
    };
  }
}

/** Forma mínima para los formularios (ADMIN y EMPLOYEE). */
export class LocationOptionResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty({ example: 'Sede Norte' }) name!: string;
  @ApiProperty({ example: '075' }) costCenterCode!: string;

  static from(l: Location): LocationOptionResponseDto {
    return { id: l.id, name: l.name, costCenterCode: l.costCenterCode };
  }
}
