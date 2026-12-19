import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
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
  advanceSeconds,
} from './helpers/auth-flow.js';
import { createTestApp, hasTestDb } from './helpers/create-test-app.js';
import { createSuperAdmin } from './helpers/super-admin.js';
import { createTestPrisma, resetDatabase } from './helpers/test-prisma.js';

describe.skipIf(!hasTestDb)('Gestión del 2FA (integración)', () => {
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

  it('código de recuperación entra una vez y me.recoveryCodesRemaining baja a 9', async () => {
    const admin = await registerCompany(app);
    const { recoveryCodes } = await enrollTwoFactor(app, admin.email, admin.password);
    const code = recoveryCodes[0] as string;

    const login = await postLogin(app, admin.email, admin.password).expect(200);
    const res = await request(server())
      .post(`${API}/auth/login/2fa`)
      .send({ challengeToken: login.body.data.challengeToken, recoveryCode: code.toLowerCase() })
      .expect(200);
    const me = await request(server())
      .get(`${API}/auth/me`)
      .set(bearer(res.body.data.accessToken))
      .expect(200);
    expect(me.body.data.recoveryCodesRemaining).toBe(9);
    expect(await prisma.auditLog.count({ where: { action: 'AUTH_RECOVERY_CODE_USED' } })).toBe(1);

    const second = await postLogin(app, admin.email, admin.password).expect(200);
    await request(server())
      .post(`${API}/auth/login/2fa`)
      .send({ challengeToken: second.body.data.challengeToken, recoveryCode: code })
      .expect(401);
  });

  it('regenerar con contraseña y TOTP da 10 nuevos y los viejos fallan; con TOTP erróneo -> 400', async () => {
    const admin = await registerCompany(app);
    const { accessToken, secret, recoveryCodes } = await enrollTwoFactor(
      app,
      admin.email,
      admin.password,
    );

    await request(server())
      .post(`${API}/auth/2fa/recovery-codes`)
      .set(bearer(accessToken))
      .send({ password: admin.password, totpCode: '000000' })
      .expect(400);
    await request(server())
      .post(`${API}/auth/2fa/recovery-codes`)
      .set(bearer(accessToken))
      .send({ password: 'Otra-Clave9', totpCode: await freshTotp(secret) })
      .expect(400);

    // el access sigue valido (la regeneracion no revoca sesiones, B-10)
    const regenerated = await request(server())
      .post(`${API}/auth/2fa/recovery-codes`)
      .set(bearer(accessToken))
      .send({ password: admin.password, totpCode: await freshTotp(secret) })
      .expect(200);
    const fresh = regenerated.body.data.recoveryCodes as string[];
    expect(fresh).toHaveLength(10);
    expect(fresh.some((c) => recoveryCodes.includes(c))).toBe(false);

    const login = await postLogin(app, admin.email, admin.password).expect(200);
    await request(server())
      .post(`${API}/auth/login/2fa`)
      .send({ challengeToken: login.body.data.challengeToken, recoveryCode: recoveryCodes[1] })
      .expect(401);
    const login2 = await postLogin(app, admin.email, admin.password).expect(200);
    await request(server())
      .post(`${API}/auth/login/2fa`)
      .send({ challengeToken: login2.body.data.challengeToken, recoveryCode: fresh[0] })
      .expect(200);
  });

  it('reset propio: access y refresh viejos -> 401 y el siguiente login pide enrolamiento', async () => {
    const admin = await registerCompany(app);
    const { accessToken, cookie, secret } = await enrollTwoFactor(app, admin.email, admin.password);
    const res = await request(server())
      .post(`${API}/auth/2fa/reset`)
      .set(bearer(accessToken))
      .send({ password: admin.password, totpCode: await freshTotp(secret) })
      .expect(200);
    expect(res.body.data).toEqual({ ok: true });

    await request(server()).get(`${API}/auth/me`).set(bearer(accessToken)).expect(401);
    await request(server()).post(`${API}/auth/refresh`).set('Cookie', cookie).expect(401);
    const login = await postLogin(app, admin.email, admin.password).expect(200);
    expect(login.body.data.mfaEnrollmentRequired).toBe(true);
    const row = await prisma.user.findUniqueOrThrow({ where: { id: admin.adminId } });
    expect(row).toMatchObject({ totpSecretEncrypted: null, totpEnabledAt: null });
    expect(await prisma.recoveryCode.count({ where: { userId: admin.adminId } })).toBe(0);
  });

  it('SUPER_ADMIN resetea el 2FA de un ADMIN (con su TOTP) y queda auditado; un ADMIN recibe 403', async () => {
    const admin = await registerCompany(app);
    const adminSession = await enrollTwoFactor(app, admin.email, admin.password);
    const sa = await createSuperAdmin(prisma);
    const saSession = await enrollTwoFactor(app, sa.email, sa.password);

    // un ADMIN no puede invocar la ruta
    await request(server())
      .post(`${API}/auth/users/${admin.adminId}/2fa/reset`)
      .set(bearer(adminSession.accessToken))
      .send({ totpCode: await freshTotp(adminSession.secret) })
      .expect(403);

    // TOTP propio erroneo -> 400
    await request(server())
      .post(`${API}/auth/users/${admin.adminId}/2fa/reset`)
      .set(bearer(saSession.accessToken))
      .send({ totpCode: '000000' })
      .expect(400);

    await request(server())
      .post(`${API}/auth/users/${admin.adminId}/2fa/reset`)
      .set(bearer(saSession.accessToken))
      .send({ totpCode: await freshTotp(saSession.secret) })
      .expect(200);
    const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: 'AUTH_2FA_RESET' } });
    expect(audit).toMatchObject({
      userId: admin.adminId,
      companyId: admin.companyId,
      newValues: { actorUserId: sa.id },
    });
    // el access del ADMIN ya no vale y su siguiente login enrola de nuevo
    await request(server()).get(`${API}/auth/me`).set(bearer(adminSession.accessToken)).expect(401);
    const login = await postLogin(app, admin.email, admin.password).expect(200);
    expect(login.body.data.mfaEnrollmentRequired).toBe(true);

    // objetivo inexistente, EMPLOYEE o SUPER_ADMIN -> 404 / id no UUID -> 400
    await request(server())
      .post(`${API}/auth/users/${sa.id}/2fa/reset`)
      .set(bearer(saSession.accessToken))
      .send({ totpCode: await freshTotp(saSession.secret) })
      .expect(404);
    await request(server())
      .post(`${API}/auth/users/no-es-uuid/2fa/reset`)
      .set(bearer(saSession.accessToken))
      .send({ totpCode: await freshTotp(saSession.secret) })
      .expect(400);
  });

  it('challenge expirado y token de enrolamiento usado en login/2fa -> 401', async () => {
    const admin = await registerCompany(app);
    const { secret } = await enrollTwoFactor(app, admin.email, admin.password);
    const login = await postLogin(app, admin.email, admin.password).expect(200);
    const challengeToken = login.body.data.challengeToken as string;
    advanceSeconds(301); // el challenge vive 5 min
    await request(server())
      .post(`${API}/auth/login/2fa`)
      .send({ challengeToken, totpCode: await freshTotp(secret) })
      .expect(401);

    // un token de enrolamiento no sirve como challenge
    const other = await registerCompany(app);
    const enrollLogin = await postLogin(app, other.email, other.password).expect(200);
    await request(server())
      .post(`${API}/auth/login/2fa`)
      .send({ challengeToken: enrollLogin.body.data.enrollmentToken, totpCode: '123456' })
      .expect(401);
  });

  it('enrolamiento: confirmar sin QR previo -> 400; código erróneo -> 401; con 2FA activo -> 409', async () => {
    const admin = await registerCompany(app);
    const login = await postLogin(app, admin.email, admin.password).expect(200);
    const enrollmentToken = login.body.data.enrollmentToken as string;
    await request(server())
      .post(`${API}/auth/2fa/verify-setup`)
      .send({ enrollmentToken, totpCode: '123456' })
      .expect(400);
    await request(server()).post(`${API}/auth/2fa/setup`).send({ enrollmentToken }).expect(200);
    await request(server())
      .post(`${API}/auth/2fa/verify-setup`)
      .send({ enrollmentToken, totpCode: '000000' })
      .expect(401);
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: admin.adminId } })).totpEnabledAt,
    ).toBeNull();

    // activar y reintentar con un token de enrolamiento viejo: tv cambió -> 401
    const done = await enrollTwoFactor(app, admin.email, admin.password);
    expect(done.recoveryCodes).toHaveLength(10);
    await request(server()).post(`${API}/auth/2fa/setup`).send({ enrollmentToken }).expect(401);

    // un token de enrolamiento válido con tv vigente fabricado a mano con 2FA activo -> 409
    const forged = await new JwtService({ secret: process.env.JWT_MFA_SECRET }).signAsync(
      { purpose: 'mfa-enrollment', tv: 1 },
      { subject: admin.adminId, issuer: 'nomiflex-api', audience: 'nomiflex-mfa', expiresIn: 300 },
    );
    await request(server())
      .post(`${API}/auth/2fa/setup`)
      .send({ enrollmentToken: forged })
      .expect(409);
  });

  it('login completo tras enrolarse con la sesión emitida', async () => {
    const admin = await registerCompany(app);
    const { secret } = await enrollTwoFactor(app, admin.email, admin.password);
    const { accessToken } = await loginWithTotp(app, admin.email, admin.password, secret);
    await request(server()).get(`${API}/auth/me`).set(bearer(accessToken)).expect(200);
  });
});
