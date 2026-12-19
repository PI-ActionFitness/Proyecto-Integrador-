import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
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
} from './helpers/auth-flow.js';
import { createTestApp, hasTestDb } from './helpers/create-test-app.js';
import { validPayload } from './helpers/register-payload.js';
import { createEmployeeUser } from './helpers/super-admin.js';
import { createTestPrisma, resetDatabase } from './helpers/test-prisma.js';

describe.skipIf(!hasTestDb)('Guards globales (integración)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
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
  });

  it('/health y /companies/register son públicos', async () => {
    await request(server()).get(`${API}/health`).expect(200);
    await request(server()).post(`${API}/companies/register`).send(validPayload()).expect(201);
  });

  it('/auth/me sin token -> 401 "No autenticado"; token alterado o basura -> 401', async () => {
    const none = await request(server()).get(`${API}/auth/me`).expect(401);
    expect(none.body).toEqual({ success: false, data: null, error: 'No autenticado' });
    const admin = await registerCompany(app);
    const { accessToken } = await enrollTwoFactor(app, admin.email, admin.password);
    const tampered = `${accessToken.slice(0, -4)}AAAA`;
    const res = await request(server()).get(`${API}/auth/me`).set(bearer(tampered)).expect(401);
    expect(res.body.error).toBe('Sesión inválida o expirada');
    await request(server()).get(`${API}/auth/me`).set(bearer('basura')).expect(401);
    await request(server())
      .get(`${API}/auth/me`)
      .set({ Authorization: `Basic ${accessToken}` })
      .expect(401);
  });

  it('un challengeToken o enrollmentToken como Bearer -> 401', async () => {
    const admin = await registerCompany(app);
    const login = await postLogin(app, admin.email, admin.password).expect(200);
    await request(server())
      .get(`${API}/auth/me`)
      .set(bearer(login.body.data.enrollmentToken))
      .expect(401);
  });

  it('un access firmado con otro secreto o con otro rol/empresa forjado -> 401', async () => {
    const admin = await registerCompany(app);
    const forged = await new JwtService({
      secret: 'otro-secreto-de-mas-de-32-caracteres-xx',
    }).signAsync(
      { role: 'SUPER_ADMIN', companyId: null, employeeId: null, tv: 0 },
      { subject: admin.adminId, issuer: 'nomiflex-api', audience: 'nomiflex-api', expiresIn: 600 },
    );
    await request(server()).get(`${API}/auth/me`).set(bearer(forged)).expect(401);
  });

  it('el rol del Actor sale de la BD, no del token: tv incrementado en BD -> 401', async () => {
    const admin = await registerCompany(app);
    const { accessToken } = await enrollTwoFactor(app, admin.email, admin.password);
    await request(server()).get(`${API}/auth/me`).set(bearer(accessToken)).expect(200);
    await prisma.user.update({
      where: { id: admin.adminId },
      data: { tokenVersion: { increment: 1 } },
    });
    await request(server()).get(`${API}/auth/me`).set(bearer(accessToken)).expect(401);
  });

  it('UPDATE status=INACTIVE hecho por la app Next -> la siguiente petición es 401', async () => {
    const admin = await registerCompany(app);
    const emp = await createEmployeeUser(prisma, admin.companyId);
    const res = await postLogin(app, emp.email, emp.password).expect(200);
    const token = res.body.data.accessToken as string;
    await request(server()).get(`${API}/auth/me`).set(bearer(token)).expect(200);
    await prisma.$executeRawUnsafe(
      `UPDATE "User" SET "status" = 'INACTIVE' WHERE "id" = '${emp.id}'`,
    );
    await request(server()).get(`${API}/auth/me`).set(bearer(token)).expect(401);
  });

  it('empleado vinculado desactivado -> 401', async () => {
    const admin = await registerCompany(app);
    const emp = await createEmployeeUser(prisma, admin.companyId);
    const res = await postLogin(app, emp.email, emp.password).expect(200);
    const token = res.body.data.accessToken as string;
    await prisma.employee.update({ where: { id: emp.employeeId }, data: { isActive: false } });
    await request(server()).get(`${API}/auth/me`).set(bearer(token)).expect(401);
  });

  it('roles: EMPLOYEE en rutas de ADMIN -> 403; sin token -> 401', async () => {
    const admin = await registerCompany(app);
    const emp = await createEmployeeUser(prisma, admin.companyId);
    const res = await postLogin(app, emp.email, emp.password).expect(200);
    const body = { password: emp.password, totpCode: '123456' };
    await request(server())
      .post(`${API}/auth/2fa/recovery-codes`)
      .set(bearer(res.body.data.accessToken))
      .send(body)
      .expect(403);
    await request(server()).post(`${API}/auth/2fa/recovery-codes`).send(body).expect(401);
    await request(server()).post(`${API}/auth/logout-all`).expect(401);
  });

  it('una ruta inexistente protegida responde 404 (sin filtrar nada)', async () => {
    await request(server()).get(`${API}/no-existe`).expect(404);
  });
});
