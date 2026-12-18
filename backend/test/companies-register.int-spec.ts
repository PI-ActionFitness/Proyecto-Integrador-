import type { INestApplication } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { createTestApp, hasTestDb } from './helpers/create-test-app.js';
import { type Payload, validPayload } from './helpers/register-payload.js';
import { createTestPrisma, resetDatabase } from './helpers/test-prisma.js';

const URL = '/api/v1/companies/register';
const SENSITIVE = ['password', 'securityPin', 'pin', 'hash', 'token'];

function keysDeep(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) value.forEach((v) => keysDeep(v, out));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      out.push(k);
      keysDeep(v, out);
    }
  }
  return out;
}

describe.skipIf(!hasTestDb)('POST /companies/register (integración)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  const post = (body: unknown) =>
    request(app.getHttpServer())
      .post(URL)
      .send(body as object);
  const counts = async () => ({
    companies: await prisma.company.count(),
    users: await prisma.user.count(),
    locations: await prisma.location.count(),
  });

  beforeAll(async () => {
    app = await createTestApp();
    prisma = createTestPrisma();
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
  });
  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  it('CA-1/CA-4/CA-5: 201 y datos persistidos con companyId', async () => {
    const payload = validPayload({
      company: { ...validPayload().company, nit: '900.123.456-8' },
      admin: { email: 'Dueno@Ejemplo.co', password: 'Clave-Segura1', pin: '4821' },
    });
    const res = await post(payload).expect(201);
    expect(res.body.success).toBe(true);
    expect(res.body.error).toBeNull();
    const { company, admin, location } = res.body.data;
    expect(company.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(company.nit).toBe('900123456-8');
    expect(admin).toMatchObject({ email: 'dueno@ejemplo.co', role: 'ADMIN', status: 'ACTIVE' });

    const dbCompany = await prisma.company.findUniqueOrThrow({ where: { id: company.id } });
    expect(dbCompany).toMatchObject({ nit: '900123456', verificationDigit: 8 });
    const user = await prisma.user.findUniqueOrThrow({ where: { id: admin.id } });
    expect(user).toMatchObject({ companyId: company.id, role: 'ADMIN', status: 'ACTIVE' });
    expect(user.password.startsWith('$2')).toBe(true);
    expect(user.securityPin?.startsWith('$2')).toBe(true);
    expect(await bcrypt.compare('Clave-Segura1', user.password)).toBe(true);
    expect(await bcrypt.compare('4821', user.securityPin ?? '')).toBe(true);
    const loc = await prisma.location.findUniqueOrThrow({ where: { id: location.id } });
    expect(loc.companyId).toBe(company.id);
  });

  it('la respuesta no contiene datos sensibles', async () => {
    const res = await post(validPayload()).expect(201);
    const keys = keysDeep(res.body).map((k) => k.toLowerCase());
    for (const s of SENSITIVE) expect(keys).not.toContain(s.toLowerCase());
  });

  const invalid: [string, (p: Payload) => void][] = [
    ['falta razón social', (p) => delete p.company.name],
    ['falta NIT', (p) => delete p.company.nit],
    ['DV erróneo', (p) => (p.company.nit = '900123456-1')],
    ['NIT con letras', (p) => (p.company.nit = '90012345A-8')],
    ['correo inválido', (p) => (p.admin.email = 'no-es-correo')],
    ['contraseña sin mayúscula', (p) => (p.admin.password = 'clave-segura1')],
    ['contraseña corta', (p) => (p.admin.password = 'Abc123xyz')],
    ['contraseña > 64', (p) => (p.admin.password = 'Aa1' + 'x'.repeat(62))],
    ['PIN de 3', (p) => (p.admin.pin = '123')],
    ['PIN de 5', (p) => (p.admin.pin = '12345')],
    ['PIN con letras', (p) => (p.admin.pin = '12a4')],
    ['taxRegime desconocido', (p) => (p.company.taxRegime = 'OTRO')],
    ['campo extra companyId', (p) => (p.companyId = 'x')],
    ['campo extra role', (p) => (p.admin.role = 'SUPER_ADMIN')],
    ['contraseña de más de 72 bytes', (p) => (p.admin.password = 'Aa1' + 'ñ'.repeat(35))],
    ['sin company', (p) => delete (p as Record<string, unknown>).company],
    ['sin admin', (p) => delete (p as Record<string, unknown>).admin],
    ['sin location', (p) => delete (p as Record<string, unknown>).location],
    ['company []', (p) => ((p as Record<string, unknown>).company = [])],
    ['admin "x"', (p) => ((p as Record<string, unknown>).admin = 'x')],
  ];
  it.each(invalid)('CA-2: %s -> 400 y nada creado', async (_n, mutate) => {
    const p = validPayload();
    mutate(p);
    const res = await post(p).expect(400);
    expect(res.body).toMatchObject({ success: false, data: null });
    expect(typeof res.body.error).toBe('string');
    expect(await counts()).toEqual({ companies: 0, users: 0, locations: 0 });
  });

  it('CA-2: cuerpo {} -> 400 (no 500) y nada creado', async () => {
    const res = await post({}).expect(400);
    expect(res.body.error).toMatch(/^Datos inválidos: /);
    expect(await counts()).toEqual({ companies: 0, users: 0, locations: 0 });
  });

  it('CA-2: JSON malformado -> 400 en español', async () => {
    const res = await request(app.getHttpServer())
      .post(URL)
      .set('Content-Type', 'application/json')
      .send('{malo')
      .expect(400);
    expect(res.body.error).toBe('El cuerpo de la solicitud no es un JSON válido');
  });

  it('CA-3: NIT repetido (también con otro formato) -> 409', async () => {
    const p = validPayload({ company: { ...validPayload().company, nit: '900123456-8' } });
    await post(p).expect(201);
    const again = validPayload({ company: { ...validPayload().company, nit: '900.123.456-8' } });
    const res = await post(again).expect(409);
    expect(res.body.error).toBe('Ya existe una empresa registrada con ese NIT');
    expect((await counts()).companies).toBe(1);
  });

  it('CA-3: concurrencia con el mismo NIT -> 1x201 y 4x409', async () => {
    const nit = validPayload().company.nit;
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        post(validPayload({ company: { ...validPayload().company, nit } })),
      ),
    );
    const codes = results.map((r) => r.status).sort();
    expect(codes).toEqual([201, 409, 409, 409, 409]);
    expect(await prisma.company.count()).toBe(1);
  });

  it('decisión 8: correo repetido (y con mayúsculas) -> 409 y no persiste empresa', async () => {
    await post(
      validPayload({ admin: { email: 'a@x.co', password: 'Clave-Segura1', pin: '4821' } }),
    ).expect(201);
    const before = await counts();
    for (const email of ['a@x.co', 'A@X.CO']) {
      const res = await post(
        validPayload({ admin: { email, password: 'Clave-Segura1', pin: '4821' } }),
      ).expect(409);
      expect(res.body.error).toBe('El correo ya está registrado');
    }
    expect(await counts()).toEqual(before);
  });

  it('RNF-05: nombre de sede repetido -> 409 y rollback de empresa y administrador', async () => {
    const first = validPayload();
    await post(first).expect(201);
    const before = await counts();
    const second = validPayload({ location: { name: first.location.name, costCenterCode: '002' } });
    const res = await post(second).expect(409);
    expect(res.body.error).toBe('Ya existe una sede con ese nombre; usa otro nombre');
    expect(await counts()).toEqual(before);
  });

  it('CA-6: dos empresas quedan aisladas por companyId', async () => {
    const a = (await post(validPayload()).expect(201)).body.data;
    const b = (await post(validPayload()).expect(201)).body.data;
    expect(a.company.id).not.toBe(b.company.id);
    for (const [x, y] of [
      [a, b],
      [b, a],
    ] as const) {
      const users = await prisma.user.findMany({ where: { companyId: x.company.id } });
      const locs = await prisma.location.findMany({ where: { companyId: x.company.id } });
      expect(users.map((u) => u.id)).toEqual([x.admin.id]);
      expect(locs.map((l) => l.id)).toEqual([x.location.id]);
      expect(JSON.stringify(y)).not.toContain(x.company.id);
    }
  });
});
