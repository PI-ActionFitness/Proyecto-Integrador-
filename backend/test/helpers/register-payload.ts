import { Nit } from '../../src/modules/companies/domain/nit.js';

let counter = 0;

/** Payload válido con NIT, correo y sede únicos; `over` reemplaza secciones completas. */
export interface Payload {
  company: Record<string, string | undefined>;
  admin: Record<string, string | undefined>;
  location: Record<string, string | undefined>;
  [extra: string]: unknown;
}

export function validPayload(over: Partial<Payload> = {}): Payload {
  counter += 1;
  const base = String(900000000 + counter * 7);
  return {
    company: {
      name: `Gimnasio ${counter} S.A.S.`,
      nit: `${base}-${Nit.computeVerificationDigit(base)}`,
      address: 'Calle 10 # 20-30',
      city: 'Barranquilla',
      phone: '+573001234567',
      taxRegime: 'RESPONSABLE_IVA',
    },
    admin: { email: `dueno${counter}@ejemplo.co`, password: 'Clave-Segura1', pin: '4821' },
    location: { name: `Sede ${counter}`, costCenterCode: '001' },
    ...over,
  };
}
