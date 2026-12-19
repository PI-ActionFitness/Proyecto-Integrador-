import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import {
  API,
  bearer,
  enrollTwoFactor,
  freshTotp,
  loginWithTotp,
  postLogin,
  registerCompany,
  restoreClock,
  useFakeClock,
  type Enrolled,
  type RegisteredAdmin,
} from './helpers/auth-flow.js';
import { createTestApp, hasTestDb } from './helpers/create-test-app.js';
import { createEmployeeUser, createSuperAdmin } from './helpers/super-admin.js';
import { createTestPrisma, resetDatabase } from './helpers/test-prisma.js';

function decodePayload(jwt: string): Record<string, unknown> {
  return JSON.parse(
    Buffer.from(jwt.split('.')[1] as string, 'base64url').toString('utf8'),
  ) as Record<string, unknown>;
}

// Criterio 30 / A-9: dos empresas, A no ve ni afecta a B.
describe.skipIf(!hasTestDb)('Aislamiento entre empresas en auth (integración)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let a: RegisteredAdmin;
  let b: RegisteredAdmin;
  let sa: Enrolled;
  let sessionA: Enrolled;
  let sessionB: Enrolled;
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
  });

  it('me de cada ADMIN devuelve solo su empresa y el JWT lleva solo su companyId', async () => {
    const meA = await request(server())
      .get(`${API}/auth/me`)
      .set(bearer(sessionA.accessToken))
      .expect(200);
    const meB = await request(server())
      .get(`${API}/auth/me`)
      .set(bearer(sessionB.accessToken))
      .expect(200);
    expect(meA.body.data).toMatchObject({ id: a.adminId, companyId: a.companyId });
    expect(meB.body.data).toMatchObject({ id: b.adminId, companyId: b.companyId });
    expect(JSON.stringify(meA.body)).not.toContain(b.companyId);
    expect(JSON.stringify(meB.body)).not.toContain(a.companyId);

    const claims = decodePayload(sessionA.accessToken);
    expect(claims).toMatchObject({ sub: a.adminId, companyId: a.companyId, role: 'ADMIN' });
    expect(JSON.stringify(claims)).not.toContain(b.companyId);
  });

  it('el rol y la empresa no se toman del cliente: un body con companyId o role -> 400', async () => {
    await request(server())
      .post(`${API}/auth/login`)
      .send({ email: a.email, password: a.password, companyId: b.companyId })
      .expect(400);
    await request(server())
      .post(`${API}/auth/2fa/recovery-codes`)
      .set(bearer(sessionA.accessToken))
      .send({
        password: a.password,
        totpCode: await freshTotp(sessionA.secret),
        role: 'SUPER_ADMIN',
      })
      .expect(400);
  });

  it('ADMIN de A no puede resetear el 2FA del ADMIN de B (403) y B conserva su 2FA', async () => {
    await request(server())
      .post(`${API}/auth/users/${b.adminId}/2fa/reset`)
      .set(bearer(sessionA.accessToken))
      .send({ totpCode: await freshTotp(sessionA.secret) })
      .expect(403);
    const row = await prisma.user.findUniqueOrThrow({ where: { id: b.adminId } });
    expect(row.totpEnabledAt).not.toBeNull();
    await request(server()).get(`${API}/auth/me`).set(bearer(sessionB.accessToken)).expect(200);
  });

  it('logout-all de A no invalida la sesión de B', async () => {
    await request(server())
      .post(`${API}/auth/logout-all`)
      .set(bearer(sessionA.accessToken))
      .expect(200);
    await request(server()).get(`${API}/auth/me`).set(bearer(sessionA.accessToken)).expect(401);
    await request(server()).get(`${API}/auth/me`).set(bearer(sessionB.accessToken)).expect(200);
    await request(server()).post(`${API}/auth/refresh`).set('Cookie', sessionB.cookie).expect(200);
  });

  it('la cookie de A en refresh devuelve solo el usuario de A', async () => {
    const res = await request(server())
      .post(`${API}/auth/refresh`)
      .set('Cookie', sessionA.cookie)
      .expect(200);
    expect(res.body.data.user).toMatchObject({ id: a.adminId, companyId: a.companyId });
    expect(JSON.stringify(res.body)).not.toContain(b.companyId);
  });

  it('desactivar la empresa A: su ADMIN y su EMPLOYEE -> 401; el ADMIN de B sigue entrando', async () => {
    const emp = await createEmployeeUser(prisma, a.companyId);
    const empLogin = await postLogin(app, emp.email, emp.password).expect(200);
    await prisma.company.update({ where: { id: a.companyId }, data: { isActive: false } });

    await request(server()).get(`${API}/auth/me`).set(bearer(sessionA.accessToken)).expect(401);
    await request(server())
      .get(`${API}/auth/me`)
      .set(bearer(empLogin.body.data.accessToken))
      .expect(401);
    await postLogin(app, a.email, a.password).expect(401);
    await postLogin(app, emp.email, emp.password).expect(401);

    const again = await loginWithTotp(app, b.email, b.password, sessionB.secret);
    await request(server()).get(`${API}/auth/me`).set(bearer(again.accessToken)).expect(200);
  });

  it('SUPER_ADMIN: companyId null en el JWT y en me; reactivar la empresa devuelve el acceso', async () => {
    const created = await createSuperAdmin(prisma);
    sa = await enrollTwoFactor(app, created.email, created.password);
    expect(sa.user).toMatchObject({ role: 'SUPER_ADMIN', companyId: null });
    expect(decodePayload(sa.accessToken)).toMatchObject({ role: 'SUPER_ADMIN', companyId: null });
    const me = await request(server())
      .get(`${API}/auth/me`)
      .set(bearer(sa.accessToken))
      .expect(200);
    expect(me.body.data.companyId).toBeNull();
    // D-8: con la empresa inactiva el SUPER_ADMIN sigue entrando
    await prisma.company.update({ where: { id: a.companyId }, data: { isActive: false } });
    await request(server()).get(`${API}/auth/me`).set(bearer(sa.accessToken)).expect(200);
  });

  it('SUPER_ADMIN con empresa asignada en BD no puede iniciar sesión (invariante)', async () => {
    const created = await createSuperAdmin(prisma);
    await prisma.user.update({ where: { id: created.id }, data: { companyId: a.companyId } });
    await postLogin(app, created.email, created.password).expect(401);
  });

  it('un EMPLOYEE de A solo ve su propia identidad', async () => {
    const empA = await createEmployeeUser(prisma, a.companyId);
    const empB = await createEmployeeUser(prisma, b.companyId);
    const resA = await postLogin(app, empA.email, empA.password).expect(200);
    const resB = await postLogin(app, empB.email, empB.password).expect(200);
    expect(resA.body.data.user).toMatchObject({
      companyId: a.companyId,
      employeeId: empA.employeeId,
    });
    expect(resB.body.data.user).toMatchObject({
      companyId: b.companyId,
      employeeId: empB.employeeId,
    });
  });
});
