import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import type { RegisterCompanyUseCase } from '../application/register-company.use-case.js';
import type { RegisteredCompany } from '../domain/company-registration.repository.js';
import { CompaniesController } from './companies.controller.js';
import type { RegisterCompanyRequestDto } from './dto/register-company.request.dto.js';

const registered: RegisteredCompany = {
  company: {
    id: 'c1',
    name: 'Gym',
    nit: '900123456',
    verificationDigit: 8,
    address: null,
    city: null,
    phone: null,
    taxRegime: 'REGIMEN_SIMPLE',
    isActive: true,
    createdAt: new Date('2026-12-18'),
  },
  admin: { id: 'u1', email: 'a@x.co' },
  location: { id: 'l1', name: 'Sede', costCenterCode: '001' },
};

describe('CompaniesController', () => {
  it('delega en el caso de uso y devuelve el DTO de respuesta sin datos sensibles', async () => {
    const execute = vi.fn().mockResolvedValue(registered);
    const controller = new CompaniesController({ execute } as unknown as RegisterCompanyUseCase);
    const dto = {
      company: {},
      admin: { password: 'x' },
      location: {},
    } as RegisterCompanyRequestDto;
    const out = await controller.register(dto);
    expect(execute).toHaveBeenCalledWith(dto);
    expect(out.company.nit).toBe('900123456-8');
    expect(out.admin).toEqual({ id: 'u1', email: 'a@x.co', role: 'ADMIN', status: 'ACTIVE' });
    expect(JSON.stringify(out)).not.toMatch(/password|pin|hash|token/i);
  });

  it('POST /companies/register: 201 y límite de 5 por 15 min', () => {
    const handler = CompaniesController.prototype.register;
    const reflector = new Reflector();
    expect(reflector.get('__httpCode__', handler)).toBe(201);
    expect(Reflect.getMetadata('THROTTLER:LIMITdefault', handler)).toBe(5);
    expect(Reflect.getMetadata('THROTTLER:TTLdefault', handler)).toBe(900_000);
  });
});
