import { describe, expect, it } from 'vitest';
import type { ActorState } from './auth-user.js';
import { canLogIn, requiresTwoFactor } from './login-policy.js';

const base: ActorState = {
  id: 'u1',
  email: 'a@x.co',
  role: 'ADMIN',
  status: 'ACTIVE',
  companyId: 'c1',
  companyActive: true,
  employeeId: null,
  employeeActive: null,
  tokenVersion: 0,
  totpEnabled: false,
};
const make = (over: Partial<ActorState>): ActorState => ({ ...base, ...over });

describe('canLogIn', () => {
  it('ADMIN activo de empresa activa entra', () => expect(canLogIn(base)).toBe(true));
  it.each(['PENDING', 'INACTIVE'] as const)('%s no entra', (status) =>
    expect(canLogIn(make({ status }))).toBe(false),
  );
  it('empresa inactiva: ADMIN y EMPLOYEE no entran (D-8)', () => {
    expect(canLogIn(make({ companyActive: false }))).toBe(false);
    expect(
      canLogIn(
        make({ role: 'EMPLOYEE', companyActive: false, employeeId: 'e', employeeActive: true }),
      ),
    ).toBe(false);
  });
  it('sin companyId (heredado) no entra, salvo SUPER_ADMIN (B-18)', () => {
    expect(canLogIn(make({ companyId: null, companyActive: null }))).toBe(false);
    expect(canLogIn(make({ role: 'SUPER_ADMIN', companyId: null, companyActive: null }))).toBe(
      true,
    );
  });
  it('SUPER_ADMIN con empresa no entra', () => {
    expect(canLogIn(make({ role: 'SUPER_ADMIN' }))).toBe(false);
  });
  it('empleado vinculado inactivo no entra; activo sí', () => {
    const e = make({ role: 'EMPLOYEE', employeeId: 'e1', employeeActive: false });
    expect(canLogIn(e)).toBe(false);
    expect(canLogIn({ ...e, employeeActive: true })).toBe(true);
  });
  it('EMPLOYEE sin empleado vinculado entra (employeeId null)', () => {
    expect(canLogIn(make({ role: 'EMPLOYEE' }))).toBe(true);
  });
});

describe('requiresTwoFactor', () => {
  it('solo SUPER_ADMIN y ADMIN', () => {
    expect(requiresTwoFactor('SUPER_ADMIN')).toBe(true);
    expect(requiresTwoFactor('ADMIN')).toBe(true);
    expect(requiresTwoFactor('EMPLOYEE')).toBe(false);
  });
});
