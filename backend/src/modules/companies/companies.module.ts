import { Module } from '@nestjs/common';
import { PasswordHasher } from '../../common/application/password-hasher.js';
import { BcryptPasswordHasher } from '../../common/infrastructure/bcrypt-password-hasher.js';
import { RegisterCompanyUseCase } from './application/register-company.use-case.js';
import { CompanyRegistrationRepository } from './domain/company-registration.repository.js';
import { PrismaCompanyRegistrationRepository } from './infrastructure/prisma-company-registration.repository.js';
import { CompaniesController } from './presentation/companies.controller.js';

@Module({
  controllers: [CompaniesController],
  providers: [
    RegisterCompanyUseCase,
    { provide: CompanyRegistrationRepository, useClass: PrismaCompanyRegistrationRepository },
    { provide: PasswordHasher, useClass: BcryptPasswordHasher },
  ],
})
export class CompaniesModule {}
