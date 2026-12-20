import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { validationExceptionFactory } from '../../../../common/presentation/validation-exception.factory.js';
import { RegisterCompanyRequestDto } from './register-company.request.dto.js';

// Mismo ValidationPipe que configureApp, sin BD ni servidor.
const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  stopAtFirstError: true,
  exceptionFactory: validationExceptionFactory,
});
const run = (body: unknown) =>
  pipe.transform(body, { type: 'body', metatype: RegisterCompanyRequestDto });

const valid = () => ({
  company: { name: 'Gimnasio Ejemplo', nit: '900.123.456-8' },
  admin: { email: 'Dueno@Ejemplo.co', password: 'Clave-Segura1' },
  location: { name: 'Sede Norte', costCenterCode: '001' },
});

async function messageOf(body: unknown): Promise<string> {
  try {
    await run(body);
  } catch (e) {
    expect(e).toBeInstanceOf(BadRequestException);
    return (e as BadRequestException).message;
  }
  throw new Error('se esperaba un 400');
}

describe('RegisterCompanyRequestDto + ValidationPipe', () => {
  it('acepta un payload válido y normaliza el correo', async () => {
    const dto = (await run(valid())) as RegisterCompanyRequestDto;
    expect(dto.admin.email).toBe('dueno@ejemplo.co');
  });

  it.each([
    ['cuerpo {}', {}],
    ['sin company', { ...valid(), company: undefined }],
    ['sin admin', { ...valid(), admin: undefined }],
    ['sin location', { ...valid(), location: undefined }],
    ['company []', { ...valid(), company: [] }],
    ['admin "x"', { ...valid(), admin: 'x' }],
    ['location null', { ...valid(), location: null }],
    ['company {}', { ...valid(), company: {} }],
  ])('%s -> 400 con mensaje en español (no 500)', async (_n, body) => {
    const msg = await messageOf(body);
    expect(msg.startsWith('Datos inválidos: ')).toBe(true);
    // Ningún mensaje por defecto de class-validator (en inglés).
    expect(msg).not.toMatch(/must be|should not|nested property/i);
  });

  it('la sede sigue las reglas de location-policy (C-2): nombre de 80 sí, de 81 no', async () => {
    const ok = { ...valid(), location: { name: 'a'.repeat(80), costCenterCode: '001' } };
    await expect(run(ok)).resolves.toBeDefined();
    const long = { ...valid(), location: { name: 'a'.repeat(81), costCenterCode: '001' } };
    expect((await messageOf(long)).startsWith('Datos inválidos: ')).toBe(true);
  });

  it('el código de centro de costos admite guion bajo (C-2)', async () => {
    const body = { ...valid(), location: { name: 'Sede Norte', costCenterCode: 'CC_01' } };
    await expect(run(body)).resolves.toBeDefined();
  });

  it('el campo admin.pin ya no se admite (D-1, HU-2.2) -> 400', async () => {
    const body = valid();
    (body.admin as Record<string, unknown>).pin = '4821';
    expect((await messageOf(body)).startsWith('Datos inválidos: ')).toBe(true);
  });

  it('contraseña de más de 72 bytes (caracteres multibyte) -> 400', async () => {
    const body = valid();
    body.admin.password = 'Aa1' + 'ñ'.repeat(35); // 38 caracteres, 73 bytes
    expect(await messageOf(body)).toContain('72 bytes');
  });

  it('campo extra companyId -> 400', async () => {
    expect(await messageOf({ ...valid(), companyId: 'x' })).toContain('Datos inválidos');
  });
});
