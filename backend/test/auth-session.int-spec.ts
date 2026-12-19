import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import {
  API,
  bearer,
  enrollTwoFactor,
  loginWithTotp,
  postLogin,
  refreshCookieOf,
  registerCompany,
  restoreClock,
  useFakeClock,
} from './helpers/auth-flow.js';
import { createTestApp, hasTestDb } from './helpers/create-test-app.js';
import { createEmployeeUser, createSuperAdmin } from './helpers/super-admin.js';
import { createTestPrisma, resetDatabase } from './helpers/test-prisma.js';

describe.skipIf(!hasTestDb)('Sesión: refresh, logout y revocación (integración)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  const server = () => app.getHttpServer();
  const refresh = (cookie: string) =>
    request(server()).post(`${API}/auth/refresh`).set('Cookie', cookie);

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

  it('refresh rota la cookie y el access nuevo funciona; el anterior se puede reusar solo una vez', async () => {
    const admin = await registerCompany(app);
    const { cookie } = await enrollTwoFactor(app, admin.email, admin.password);

    const res = await refresh(cookie).expect(200);
    const rotated = refreshCookieOf(res);
    expect(rotated).not.toBe(cookie);
    expect(res.body.data.user).toMatchObject({ id: admin.adminId, role: 'ADMIN' });
    await request(server())
      .get(`${API}/auth/me`)
      .set(bearer(res.body.data.accessToken))
      .expect(200);
    await refresh(rotated).expect(200);
  });

  it('reusar un refresh ya rotado -> 401, cae TODA sesión del usuario y queda auditado', async () => {
    const admin = await registerCompany(app);
    const first = await enrollTwoFactor(app, admin.email, admin.password);
    const second = await loginWithTotp(app, admin.email, admin.password, first.secret);

    const rotatedRes = await refresh(first.cookie).expect(200);
    const rotated = refreshCookieOf(rotatedRes);
    const reuse = await refresh(first.cookie).expect(401);
    expect(reuse.body.error).toBe('Sesión inválida o expirada');
    expect(String((reuse.headers['set-cookie'] as unknown as string[])[0])).toContain(
      'nomiflex_rt=;',
    );

    // la sesión rotada y la 2.ª sesión del mismo usuario caen; también los access vivos
    await refresh(rotated).expect(401);
    await refresh(second.cookie).expect(401);
    await request(server()).get(`${API}/auth/me`).set(bearer(second.accessToken)).expect(401);
    expect(await prisma.auditLog.count({ where: { action: 'AUTH_REFRESH_REUSE' } })).toBe(1);
  });

  it('refresh sin cookie -> 401; Origin ajeno -> 403; Origin permitido o ausente pasan', async () => {
    const admin = await registerCompany(app);
    const { cookie } = await enrollTwoFactor(app, admin.email, admin.password);
    await request(server()).post(`${API}/auth/refresh`).expect(401);
    await refresh(cookie).set('Origin', 'http://evil.example').expect(403);
    await refresh(cookie).set('Origin', 'http://localhost:3000').expect(200);
  });

  it('logout revoca ese refresh y deja viva otra sesión; es idempotente', async () => {
    const admin = await registerCompany(app);
    const a = await enrollTwoFactor(app, admin.email, admin.password);
    const b = await loginWithTotp(app, admin.email, admin.password, a.secret);

    const out = await request(server())
      .post(`${API}/auth/logout`)
      .set('Cookie', a.cookie)
      .expect(200);
    expect(out.body.data).toEqual({ ok: true });
    await refresh(a.cookie).expect(401);
    await refresh(b.cookie).expect(200);
    await request(server()).post(`${API}/auth/logout`).expect(200);
    await request(server())
      .post(`${API}/auth/logout`)
      .set('Cookie', a.cookie)
      .set('Origin', 'http://evil.example')
      .expect(403);
  });

  it('logout-all invalida todos los access y refresh del usuario', async () => {
    const admin = await registerCompany(app);
    const a = await enrollTwoFactor(app, admin.email, admin.password);
    const b = await loginWithTotp(app, admin.email, admin.password, a.secret);

    await request(server()).post(`${API}/auth/logout-all`).set(bearer(a.accessToken)).expect(200);
    for (const s of [a, b]) {
      await request(server()).get(`${API}/auth/me`).set(bearer(s.accessToken)).expect(401);
      await refresh(s.cookie).expect(401);
    }
    expect(await prisma.auditLog.count({ where: { action: 'AUTH_LOGOUT_ALL' } })).toBe(1);
  });

  it('vigencia del refresh: SUPER_ADMIN ~1 día; ADMIN y EMPLOYEE ~7 días', async () => {
    const admin = await registerCompany(app);
    const adminSession = await enrollTwoFactor(app, admin.email, admin.password);
    const sa = await createSuperAdmin(prisma);
    const saSession = await enrollTwoFactor(app, sa.email, sa.password);
    const emp = await createEmployeeUser(prisma, admin.companyId);
    const empRes = await postLogin(app, emp.email, emp.password).expect(200);

    const days = async (userId: string): Promise<number> => {
      const t = await prisma.refreshToken.findFirstOrThrow({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });
      return Math.round((t.expiresAt.getTime() - t.createdAt.getTime()) / 86_400_000);
    };
    expect(await days(sa.id)).toBe(1);
    expect(await days(admin.adminId)).toBe(7);
    expect(await days(emp.id)).toBe(7);
    expect(adminSession.accessToken).toBeDefined();
    expect(saSession.user.companyId).toBeNull();
    expect(empRes.body.data.expiresIn).toBe(900);
  });

  it('el refresh se guarda hasheado (SHA-256), nunca en claro', async () => {
    const admin = await registerCompany(app);
    const { cookie } = await enrollTwoFactor(app, admin.email, admin.password);
    const token = cookie.split('=')[1] as string;
    const rows = await prisma.refreshToken.findMany({ where: { userId: admin.adminId } });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(rows[0]?.tokenHash).not.toContain(token);
  });
});
