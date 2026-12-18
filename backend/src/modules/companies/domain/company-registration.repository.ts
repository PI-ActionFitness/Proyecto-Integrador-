import type { TaxRegime } from './tax-regime.js';

export interface NewCompanyRegistration {
  company: {
    name: string;
    nit: string;
    verificationDigit: number;
    address: string | null;
    city: string | null;
    phone: string | null;
    taxRegime: TaxRegime | null;
  };
  admin: { email: string; passwordHash: string; pinHash: string };
  location: { name: string; costCenterCode: string };
}

export interface RegisteredCompany {
  company: {
    id: string;
    name: string;
    nit: string;
    verificationDigit: number;
    address: string | null;
    city: string | null;
    phone: string | null;
    taxRegime: TaxRegime | null;
    isActive: boolean;
    createdAt: Date;
  };
  admin: { id: string; email: string };
  location: { id: string; name: string; costCenterCode: string };
}

export abstract class CompanyRegistrationRepository {
  /**
   * Crea en UNA transacción Company + User(ADMIN, ACTIVE, companyId) + Location(companyId).
   * Todo o nada (RNF-05). Lanza CompanyNitTakenError | AdminEmailTakenError | LocationNameTakenError.
   */
  abstract registerWithInitialAdmin(data: NewCompanyRegistration): Promise<RegisteredCompany>;
}
