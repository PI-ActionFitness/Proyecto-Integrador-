import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import {
  API,
  bearer,
  enrollTwoFactor,
  keysDeep,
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

// HU-3.1: crear, listar, ver, editar y activar/desactivar sedes (rutas, roles, auditoría).
describe.skipIf(!hasTestDb)('Sedes /locations (integración)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let admin: RegisteredAdmin;
  let session: Enrolled;
  const server = () => app.getHttpServer();
  const auth = () => bearer(session.accessToken);

  const create = (name: string, costCenterCode: string) =>
    request(server()).post(`${API}/locations`).set(auth()).send({ name, costCenterCode });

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
    admin = await registerCompany(app);
    session = await enrollTwoFactor(app, admin.email, admin.password);
  });

  it('ADMIN crea -> 201, fila con su companyId activa y AuditLog CREATE_LOCATION', async () => {
    const res = await create('Sede Norte', '075').expect(201);
    expect(res.body).toMatchObject({
      success: true,
      error: null,
      data: { name: 'Sede Norte', costCenterCode: '075', isActive: true },
    });
    const row = await prisma.location.findUniqueOrThrow({ where: { id: res.body.data.id } });
    expect(row).toMatchObject({ companyId: admin.companyId, isActive: true });
    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: 'CREATE_LOCATION' } });
    expect(log).toMatchObject({
      userId: admin.adminId,
      companyId: admin.companyId,
      resource: `Location:${res.body.data.id}`,
    });
  });

  it('companyId o isActive en el cuerpo -> 400', async () => {
    await request(server())
      .post(`${API}/locations`)
      .set(auth())
      .send({ name: 'Sede X', costCenterCode: '1', companyId: 'otra' })
      .expect(400);
    await request(server())
      .post(`${API}/locations`)
      .set(auth())
      .send({ name: 'Sede X', costCenterCode: '1', isActive: false })
      .expect(400);
  });

  it('nombre repetido sin distinguir mayúsculas -> 409; código repetido -> 409; nombre de inactiva -> 409', async () => {
    await create('Sede Norte', '075').expect(201);
    const byName = await create('sede norte', '076').expect(409);
    expect(byName.body.error).toBe('Ya existe una sede con ese nombre en tu empresa');
    const byCode = await create('Otra Sede', '075').expect(409);
    expect(byCode.body.error).toBe(
      'Ya existe una sede con ese código de centro de costos en tu empresa',
    );
    // sede inactiva sigue bloqueando su nombre
    const second = await create('Sede Sur', '077').expect(201);
    await request(server())
      .patch(`${API}/locations/${second.body.data.id}/status`)
      .set(auth())
      .send({ isActive: false })
      .expect(200);
    await create('SEDE SUR', '078').expect(409);
  });

  it('listado: incluye la sede inicial, ordenado por nombre y con meta', async () => {
    await create('AAA Primera', '1').expect(201);
    const res = await request(server()).get(`${API}/locations`).set(auth()).expect(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data[0].name).toBe('AAA Primera');
    expect(res.body.meta).toEqual({ page: 1, pageSize: 20, total: 2 });
  });

  it('filtro isActive=false y paginación', async () => {
    const a = await create('Sede A', '1').expect(201);
    await create('Sede B', '2').expect(201); // con la inicial hay 3 activas
    await request(server())
      .patch(`${API}/locations/${a.body.data.id}/status`)
      .set(auth())
      .send({ isActive: false })
      .expect(200);

    const inactive = await request(server())
      .get(`${API}/locations?isActive=false`)
      .set(auth())
      .expect(200);
    expect(inactive.body.data.map((l: { id: string }) => l.id)).toEqual([a.body.data.id]);
    expect(inactive.body.meta.total).toBe(1);

    const p1 = await request(server()).get(`${API}/locations?pageSize=2`).set(auth()).expect(200);
    expect(p1.body.data).toHaveLength(2);
    expect(p1.body.meta).toEqual({ page: 1, pageSize: 2, total: 3 });
    const p2 = await request(server())
      .get(`${API}/locations?pageSize=2&page=2`)
      .set(auth())
      .expect(200);
    expect(p2.body.data).toHaveLength(1);
    await request(server()).get(`${API}/locations?pageSize=101`).set(auth()).expect(400);
  });

  it('detalle -> 200', async () => {
    const c = await create('Sede Norte', '075').expect(201);
    const res = await request(server())
      .get(`${API}/locations/${c.body.data.id}`)
      .set(auth())
      .expect(200);
    expect(res.body.data).toMatchObject({ id: c.body.data.id, name: 'Sede Norte' });
  });

  it('PATCH nombre -> 200 y AuditLog UPDATE_LOCATION con old/new; PATCH {} -> 400', async () => {
    const c = await create('Sede Norte', '075').expect(201);
    const id = c.body.data.id as string;
    const res = await request(server())
      .patch(`${API}/locations/${id}`)
      .set(auth())
      .send({ name: 'Sede Nueva' })
      .expect(200);
    expect(res.body.data.name).toBe('Sede Nueva');
    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: 'UPDATE_LOCATION' } });
    expect(log.oldValues).toEqual({ name: 'Sede Norte' });
    expect(log.newValues).toEqual({ name: 'Sede Nueva' });
    await request(server()).patch(`${API}/locations/${id}`).set(auth()).send({}).expect(400);
    await request(server())
      .patch(`${API}/locations/${id}`)
      .set(auth())
      .send({ name: null })
      .expect(400);
  });

  it('desactivar con 2 activas -> 200 + AuditLog; la última -> 409 y sigue activa; reactivar -> 200', async () => {
    const initial = await prisma.location.findFirstOrThrow({
      where: { companyId: admin.companyId },
    });
    const second = await create('Sede Norte', '075').expect(201);

    await request(server())
      .patch(`${API}/locations/${second.body.data.id}/status`)
      .set(auth())
      .send({ isActive: false })
      .expect(200);
    expect(await prisma.auditLog.count({ where: { action: 'DEACTIVATE_LOCATION' } })).toBe(1);

    const last = await request(server())
      .patch(`${API}/locations/${initial.id}/status`)
      .set(auth())
      .send({ isActive: false })
      .expect(409);
    expect(last.body.error).toBe('No puedes desactivar la última sede activa de tu empresa');
    expect((await prisma.location.findUniqueOrThrow({ where: { id: initial.id } })).isActive).toBe(
      true,
    );

    await request(server())
      .patch(`${API}/locations/${second.body.data.id}/status`)
      .set(auth())
      .send({ isActive: true })
      .expect(200);
    expect(await prisma.auditLog.count({ where: { action: 'ACTIVATE_LOCATION' } })).toBe(1);
  });

  it('dos desactivaciones simultáneas de las 2 únicas activas -> un 200, un 409 y queda 1 activa', async () => {
    const initial = await prisma.location.findFirstOrThrow({
      where: { companyId: admin.companyId },
    });
    const second = await create('Sede Norte', '075').expect(201);
    const off = (id: string) =>
      request(server())
        .patch(`${API}/locations/${id}/status`)
        .set(auth())
        .send({ isActive: false });

    const [r1, r2] = await Promise.all([off(initial.id), off(second.body.data.id as string)]);
    expect([r1.status, r2.status].sort()).toEqual([200, 409]);
    expect(
      await prisma.location.count({ where: { companyId: admin.companyId, isActive: true } }),
    ).toBe(1);
  });

  it('EMPLOYEE: /active -> 200 con solo id, name y costCenterCode y solo activas; el resto -> 403', async () => {
    const second = await create('Sede Norte', '075').expect(201);
    await request(server())
      .patch(`${API}/locations/${second.body.data.id}/status`)
      .set(auth())
      .send({ isActive: false })
      .expect(200);

    const emp = await createEmployeeUser(prisma, admin.companyId);
    const login = await postLogin(app, emp.email, emp.password).expect(200);
    const token = bearer(login.body.data.accessToken as string);

    const res = await request(server()).get(`${API}/locations/active`).set(token).expect(200);
    expect(res.body.data).toHaveLength(1);
    expect(Object.keys(res.body.data[0]).sort()).toEqual(['costCenterCode', 'id', 'name']);
    expect(res.body.meta.total).toBe(1);
    await request(server()).get(`${API}/locations/active?isActive=false`).set(token).expect(400);

    await request(server())
      .post(`${API}/locations`)
      .set(token)
      .send({ name: 'Sede X', costCenterCode: '9' })
      .expect(403);
    await request(server()).patch(`${API}/locations/x`).set(token).send({ name: 'Zz' }).expect(403);
    await request(server()).get(`${API}/locations`).set(token).expect(403);
    await request(server()).get(`${API}/locations/${second.body.data.id}`).set(token).expect(403);
  });

  it('SUPER_ADMIN -> 403 en todas; sin token -> 401', async () => {
    const created = await createSuperAdmin(prisma);
    const sa = await enrollTwoFactor(app, created.email, created.password);
    const token = bearer(sa.accessToken);
    await request(server()).get(`${API}/locations`).set(token).expect(403);
    await request(server()).get(`${API}/locations/active`).set(token).expect(403);
    await request(server()).get(`${API}/locations/x`).set(token).expect(403);
    await request(server())
      .post(`${API}/locations`)
      .set(token)
      .send({ name: 'Sede X', costCenterCode: '9' })
      .expect(403);
    await request(server()).patch(`${API}/locations/x`).set(token).send({ name: 'Zz' }).expect(403);
    await request(server())
      .patch(`${API}/locations/x/status`)
      .set(token)
      .send({ isActive: false })
      .expect(403);

    await request(server()).get(`${API}/locations`).expect(401);
    await request(server()).get(`${API}/locations/active`).expect(401);
  });

  it('ninguna respuesta contiene companyId', async () => {
    const c = await create('Sede Norte', '075').expect(201);
    const list = await request(server()).get(`${API}/locations`).set(auth()).expect(200);
    const detail = await request(server())
      .get(`${API}/locations/${c.body.data.id}`)
      .set(auth())
      .expect(200);
    for (const body of [c.body, list.body, detail.body]) {
      expect(keysDeep(body)).not.toContain('companyId');
    }
  });
});
