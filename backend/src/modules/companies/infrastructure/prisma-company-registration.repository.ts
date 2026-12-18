import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/infrastructure/prisma/prisma.service.js';
import { Prisma } from '../../../generated/prisma/client.js';
import {
  CompanyRegistrationRepository,
  type NewCompanyRegistration,
  type RegisteredCompany,
} from '../domain/company-registration.repository.js';
import {
  AdminEmailTakenError,
  CompanyNitTakenError,
  LocationNameTakenError,
} from '../domain/company-errors.js';

function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}

@Injectable()
export class PrismaCompanyRegistrationRepository extends CompanyRegistrationRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  registerWithInitialAdmin(data: NewCompanyRegistration): Promise<RegisteredCompany> {
    return this.prisma.$transaction(async (tx) => {
      // P2002 se traduce según el paso que falla: cada insert solo puede violar un único.
      const company = await tx.company
        .create({
          data: data.company,
          select: {
            id: true,
            name: true,
            nit: true,
            verificationDigit: true,
            address: true,
            city: true,
            phone: true,
            taxRegime: true,
            isActive: true,
            createdAt: true,
          },
        })
        .catch((e: unknown) => {
          throw isUniqueViolation(e) ? new CompanyNitTakenError() : e;
        });

      // Filas heredadas pueden tener el correo con mayúsculas.
      const existing = await tx.user.findFirst({
        where: { email: { equals: data.admin.email, mode: 'insensitive' } },
        select: { id: true },
      });
      if (existing) throw new AdminEmailTakenError();

      const admin = await tx.user
        .create({
          data: {
            email: data.admin.email,
            password: data.admin.passwordHash,
            securityPin: data.admin.pinHash,
            role: 'ADMIN',
            status: 'ACTIVE',
            companyId: company.id,
          },
          select: { id: true, email: true },
        })
        .catch((e: unknown) => {
          throw isUniqueViolation(e) ? new AdminEmailTakenError() : e;
        });

      const location = await tx.location
        .create({
          data: { ...data.location, companyId: company.id },
          select: { id: true, name: true, costCenterCode: true },
        })
        .catch((e: unknown) => {
          throw isUniqueViolation(e) ? new LocationNameTakenError() : e;
        });

      return { company, admin, location };
    });
  }
}
