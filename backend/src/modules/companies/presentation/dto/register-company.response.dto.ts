import { ApiProperty } from '@nestjs/swagger';
import type { RegisteredCompany } from '../../domain/company-registration.repository.js';
import { TAX_REGIMES, type TaxRegime } from '../../domain/tax-regime.js';

export class CompanyResponseDto {
  @ApiProperty({ description: 'Identificador del tenant (UUID)' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ example: '900123456-8' }) nit!: string;
  @ApiProperty({ nullable: true, type: String }) address!: string | null;
  @ApiProperty({ nullable: true, type: String }) city!: string | null;
  @ApiProperty({ nullable: true, type: String }) phone!: string | null;
  @ApiProperty({ nullable: true, enum: TAX_REGIMES }) taxRegime!: TaxRegime | null;
  @ApiProperty() isActive!: boolean;
  @ApiProperty() createdAt!: Date;
}

export class AdminResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() email!: string;
  @ApiProperty({ type: String, example: 'ADMIN' }) role!: 'ADMIN';
  @ApiProperty({ type: String, example: 'ACTIVE' }) status!: 'ACTIVE';
}

export class LocationResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() costCenterCode!: string;
}

/** Sin contraseña, PIN, hashes ni tokens: el registro no emite sesión. */
export class RegisterCompanyResponseDto {
  @ApiProperty({ type: CompanyResponseDto }) company!: CompanyResponseDto;
  @ApiProperty({ type: AdminResponseDto }) admin!: AdminResponseDto;
  @ApiProperty({ type: LocationResponseDto }) location!: LocationResponseDto;

  static from(r: RegisteredCompany): RegisterCompanyResponseDto {
    return {
      company: {
        id: r.company.id,
        name: r.company.name,
        nit: `${r.company.nit}-${r.company.verificationDigit}`,
        address: r.company.address,
        city: r.company.city,
        phone: r.company.phone,
        taxRegime: r.company.taxRegime,
        isActive: r.company.isActive,
        createdAt: r.company.createdAt,
      },
      admin: { id: r.admin.id, email: r.admin.email, role: 'ADMIN', status: 'ACTIVE' },
      location: {
        id: r.location.id,
        name: r.location.name,
        costCenterCode: r.location.costCenterCode,
      },
    };
  }
}
