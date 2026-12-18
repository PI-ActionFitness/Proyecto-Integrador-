import { describe, expect, it, vi } from 'vitest';
import type { PasswordHasher } from '../../../common/application/password-hasher.js';
import {
  AdminEmailTakenError,
  CompanyNitTakenError,
  InvalidNitError,
  LocationNameTakenError,
} from '../domain/company-errors.js';
import type {
  CompanyRegistrationRepository,
  RegisteredCompany,
} from '../domain/company-registration.repository.js';
import {
  RegisterCompanyUseCase,
  type RegisterCompanyCommand,
} from './register-company.use-case.js';

const command = (
  over: Partial<RegisterCompanyCommand['company']> = {},
): RegisterCompanyCommand => ({
  company: { name: 'Gimnasio Ejemplo', nit: '900.123.456-8', ...over },
  admin: { email: 'Dueno@Ejemplo.co', password: 'Clave-Segura1', pin: '4821' },
  location: { name: 'Sede Norte', costCenterCode: '001' },
});

const registered: RegisteredCompany = {
  company: {
    id: 'c1',
    name: 'Gimnasio Ejemplo',
    nit: '900123456',
    verificationDigit: 8,
    address: null,
    city: null,
    phone: null,
    taxRegime: null,
    isActive: true,
    createdAt: new Date(),
  },
  admin: { id: 'u1', email: 'dueno@ejemplo.co' },
  location: { id: 'l1', name: 'Sede Norte', costCenterCode: '001' },
};

function setup() {
  const repo = { registerWithInitialAdmin: vi.fn().mockResolvedValue(registered) };
  const hasher = { hash: vi.fn(async (p: string) => `hash(${p})`) };
  const useCase = new RegisterCompanyUseCase(
    repo as unknown as CompanyRegistrationRepository,
    hasher as unknown as PasswordHasher,
  );
  return { repo, hasher, useCase };
}

describe('RegisterCompanyUseCase', () => {
  it('NIT inválido: error sin llamar al hasher ni al repositorio', async () => {
    const { repo, hasher, useCase } = setup();
    await expect(useCase.execute(command({ nit: '900123456-1' }))).rejects.toThrow(InvalidNitError);
    expect(hasher.hash).not.toHaveBeenCalled();
    expect(repo.registerWithInitialAdmin).not.toHaveBeenCalled();
  });

  it('normaliza correo y NIT, y entrega hashes (nunca texto plano) al repositorio', async () => {
    const { repo, hasher, useCase } = setup();
    const result = await useCase.execute(command());
    expect(hasher.hash).toHaveBeenCalledTimes(2);
    const arg = repo.registerWithInitialAdmin.mock.calls[0]![0];
    expect(arg.admin).toEqual({
      email: 'dueno@ejemplo.co',
      passwordHash: 'hash(Clave-Segura1)',
      pinHash: 'hash(4821)',
    });
    expect(arg.company).toMatchObject({ nit: '900123456', verificationDigit: 8, address: null });
    expect(JSON.stringify(arg)).not.toContain('"Clave-Segura1"');
    expect(result).toBe(registered);
  });

  it.each([new CompanyNitTakenError(), new AdminEmailTakenError(), new LocationNameTakenError()])(
    'propaga %o',
    async (error) => {
      const { repo, useCase } = setup();
      repo.registerWithInitialAdmin.mockRejectedValue(error);
      await expect(useCase.execute(command())).rejects.toBe(error);
    },
  );
});
