import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '../../../common/application/password-hasher.js';
import { CompanyRegistrationRepository } from '../domain/company-registration.repository.js';
import type { RegisteredCompany } from '../domain/company-registration.repository.js';
import { Nit } from '../domain/nit.js';
import type { TaxRegime } from '../domain/tax-regime.js';

export interface RegisterCompanyCommand {
  company: {
    name: string;
    nit: string;
    address?: string;
    city?: string;
    phone?: string;
    taxRegime?: TaxRegime;
  };
  admin: { email: string; password: string; pin: string };
  location: { name: string; costCenterCode: string };
}

@Injectable()
export class RegisterCompanyUseCase {
  constructor(
    private readonly repository: CompanyRegistrationRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  async execute(command: RegisterCompanyCommand): Promise<RegisteredCompany> {
    const nit = Nit.parse(command.company.nit);
    const email = command.admin.email.trim().toLowerCase();
    // bcrypt es lento: se hace antes de abrir la transacción para mantenerla corta.
    const [passwordHash, pinHash] = await Promise.all([
      this.hasher.hash(command.admin.password),
      this.hasher.hash(command.admin.pin),
    ]);
    return this.repository.registerWithInitialAdmin({
      company: {
        name: command.company.name,
        nit: nit.base,
        verificationDigit: nit.verificationDigit,
        address: command.company.address ?? null,
        city: command.company.city ?? null,
        phone: command.company.phone ?? null,
        taxRegime: command.company.taxRegime ?? null,
      },
      admin: { email, passwordHash, pinHash },
      location: command.location,
    });
  }
}
