import { Module } from '@nestjs/common';
import { RegisterCompanyUseCase } from './application/register-company.use-case.js';
import { CompanyRegistrationRepository } from './domain/company-registration.repository.js';
import { PrismaCompanyRegistrationRepository } from './infrastructure/prisma-company-registration.repository.js';
import { CompaniesController } from './presentation/companies.controller.js';

@Module({
  controllers: [CompaniesController],
  providers: [
    RegisterCompanyUseCase,
    { provide: CompanyRegistrationRepository, useClass: PrismaCompanyRegistrationRepository },
  ],
})
export class CompaniesModule {}
