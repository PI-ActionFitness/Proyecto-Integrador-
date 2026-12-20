import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import {
  API,
  bearer,
  enrollTwoFactor,
  postLogin,
  registerCompany,
  restoreClock,
  useFakeClock,
  type Enrolled,
  type RegisteredAdmin,
} from './helpers/auth-flow.js';
import { createTestApp, hasTestDb } from './helpers/create-test-app.js';
import { createEmployeeUser } from './helpers/super-admin.js';
import { createTestPrisma, resetDatabase } from './helpers/test-prisma.js';

// HU-3.1 criterio 6: dos empresas, A no ve ni modifica las sedes de B.
describe.skipIf(!hasTestDb)('Aislamiento de sedes entre empresas (integración)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let a: RegisteredAdmin;
  let b: RegisteredAdmin;
  let sessionA: Enrolled;
  let sessionB: Enrolled;
  let locationB: string;
  const server = () => app.getHttpServer();

  beforeAll(async () => {
    useFakeClock();
    app = await createTestApp();
    prisma = createTestPrisma();
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
    restoreClock();
  });
  beforeEach(async () => {
    await resetDatabase(prisma);
    a = await registerCompany(app);
    b = await registerCompany(app);
    sessionA = await enrollTwoFactor(app, a.email, a.password);
    sessionB = await enrollTwoFactor(app, b.email, b.password);
    locationB = (await prisma.location.findFirstOrThrow({ where: { companyId: b.companyId } })).id;
  });

  it('ADMIN A lista solo sus sedes y el total solo cuenta las de A', async () => {
    await request(server())
      .post(`${API}/locations`)
      .set(bearer(sessionB.accessToken))
      .send({ name: 'Sede extra B', costCenterCode: '900' })
      .expect(201);
    const res = await request(server())
      .get(`${API}/locations`)
      .set(bearer(sessionA.accessToken))
      .expect(200);
    const idsA = (await prisma.location.findMany({ where: { companyId: a.companyId } })).map(
      (l) => l.id,
    );
    expect(res.body.data.map((l: { id: string }) => l.id).sort()).toEqual(idsA.sort());
    expect(res.body.meta.total).toBe(1);
    expect(JSON.stringify(res.body)).not.toContain(locationB);
  });

  it('GET de una sede de B -> 404 con el mismo cuerpo que un id inventado', async () => {
    const other = await request(server())
      .get(`${API}/locations/${locationB}`)
      .set(bearer(sessionA.accessToken))
      .expect(404);
    const fake = await request(server())
      .get(`${API}/locations/00000000-0000-4000-8000-000000000000`)
      .set(bearer(sessionA.accessToken))
      .expect(404);
    expect(other.body).toEqual(fake.body);
  });

  it('PATCH y PATCH status de una sede de B -> 404 y B no cambia (ni AuditLog nuevo)', async () => {
    const before = await prisma.location.findUniqueOrThrow({ where: { id: locationB } });
    const logsBefore = await prisma.auditLog.count();

    await request(server())
      .patch(`${API}/locations/${locationB}`)
      .set(bearer(sessionA.accessToken))
      .send({ name: 'Hackeada' })
      .expect(404);
    await request(server())
      .patch(`${API}/locations/${locationB}/status`)
      .set(bearer(sessionA.accessToken))
      .send({ isActive: false })
      .expect(404);

    const after = await prisma.location.findUniqueOrThrow({ where: { id: locationB } });
    expect(after).toEqual(before);
    expect(await prisma.auditLog.count()).toBe(logsBefore);
  });

  it('A y B pueden crear una sede con el mismo nombre y código', async () => {
    for (const session of [sessionA, sessionB]) {
      await request(server())
        .post(`${API}/locations`)
        .set(bearer(session.accessToken))
        .send({ name: 'Sede Centro', costCenterCode: '555' })
        .expect(201);
    }
  });

  it('la regla de última activa cuenta solo las sedes de la empresa', async () => {
    // B tiene 2 activas; A solo 1. Aun así A no puede desactivar la suya.
    await request(server())
      .post(`${API}/locations`)
      .set(bearer(sessionB.accessToken))
      .send({ name: 'Sede extra B', costCenterCode: '900' })
      .expect(201);
    const locationA = (
      await prisma.location.findFirstOrThrow({ where: { companyId: a.companyId } })
    ).id;
    await request(server())
      .patch(`${API}/locations/${locationA}/status`)
      .set(bearer(sessionA.accessToken))
      .send({ isActive: false })
      .expect(409);
  });

  it('EMPLOYEE de A en /active ve solo las activas de A', async () => {
    const emp = await createEmployeeUser(prisma, a.companyId);
    const login = await postLogin(app, emp.email, emp.password).expect(200);
    const res = await request(server())
      .get(`${API}/locations/active`)
      .set(bearer(login.body.data.accessToken as string))
      .expect(200);
    expect(res.body.meta.total).toBe(1);
    expect(JSON.stringify(res.body)).not.toContain(locationB);
  });
});
