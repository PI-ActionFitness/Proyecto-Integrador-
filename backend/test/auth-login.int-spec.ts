import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import {
  API,
  bearer,
  enrollTwoFactor,
  freshTotp,
  keysDeep,
  loginWithTotp,
  postLogin,
  registerCompany,
  restoreClock,
  useFakeClock,
} from './helpers/auth-flow.js';
import { createTestApp, hasTestDb } from './helpers/create-test-app.js';
import { createEmployeeUser } from './helpers/super-admin.js';
import { createTestPrisma, resetDatabase } from './helpers/test-prisma.js';

const FORBIDDEN_KEYS = ['password', 'securitypin', 'passwordhash', 'refreshtoken', 'hash'];

describe.skipIf(!hasTestDb)('Login, 2FA y sesión (integración)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;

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

  it('ADMIN: login -> enrolamiento -> sesión con cookie y 10 códigos; secreto cifrado en BD', async () => {
    const admin = await registerCompany(app);
    const login = await postLogin(app, admin.email, admin.password).expect(200);
    expect(login.body.data).toMatchObject({
      mfaRequired: false,
      mfaEnrollmentRequired: true,
      expiresIn: 600,
    });
    const enrollmentToken = login.body.data.enrollmentToken as string;
    expect(login.headers['set-cookie']).toBeUndefined();

    const setup = await request(app.getHttpServer())
      .post(`${API}/auth/2fa/setup`)
      .send({ enrollmentToken })
      .expect(200);
    const { otpauthUri, manualEntryKey, issuer, algorithm, digits, period } = setup.body.data;
    expect(otpauthUri).toMatch(/^otpauth:\/\/totp\/Nomiflex:/);
    expect({ issuer, algorithm, digits, period }).toEqual({
      issuer: 'Nomiflex',
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
    });
    const secret = String(manualEntryKey).replace(/\s/g, '');

    const verify = await request(app.getHttpServer())
      .post(`${API}/auth/2fa/verify-setup`)
      .send({ enrollmentToken, totpCode: await freshTotp(secret) })
      .expect(200);
    const cookie = String((verify.headers['set-cookie'] as unknown as string[])[0]);
    expect(cookie).toMatch(/^nomiflex_rt=/);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Path=/api/v1/auth');
    expect(verify.body.data).toMatchObject({
      mfaRequired: false,
      tokenType: 'Bearer',
      expiresIn: 900,
      user: { role: 'ADMIN', companyId: admin.companyId, twoFactorEnabled: true },
    });
    expect(verify.body.data.recoveryCodes).toHaveLength(10);

    const row = await prisma.user.findUniqueOrThrow({ where: { id: admin.adminId } });
    expect(row.totpSecretEncrypted?.startsWith('v1.')).toBe(true);
    expect(row.totpSecretEncrypted).not.toContain(secret);
    expect(row.totpEnabledAt).not.toBeNull();
    expect(row.securityPin).toBeNull();
    expect(await prisma.recoveryCode.count({ where: { userId: admin.adminId } })).toBe(10);
    // los códigos se guardan hasheados, nunca en claro
    for (const code of verify.body.data.recoveryCodes as string[]) {
      const stored = await prisma.recoveryCode.findMany({ where: { codeHash: code } });
      expect(stored).toHaveLength(0);
    }
  });

  it('con 2FA activo: login -> mfaRequired -> login/2fa; el mismo código otra vez -> 401 (replay)', async () => {
    const admin = await registerCompany(app);
    const { secret } = await enrollTwoFactor(app, admin.email, admin.password);

    const login = await postLogin(app, admin.email, admin.password).expect(200);
    expect(login.body.data).toMatchObject({ mfaRequired: true, expiresIn: 300 });
    const challengeToken = login.body.data.challengeToken as string;
    const code = await freshTotp(secret);
    await request(app.getHttpServer())
      .post(`${API}/auth/login/2fa`)
      .send({ challengeToken, totpCode: code })
      .expect(200);
    const replay = await request(app.getHttpServer())
      .post(`${API}/auth/login/2fa`)
      .send({ challengeToken, totpCode: code })
      .expect(401);
    expect(replay.body).toEqual({
      success: false,
      data: null,
      error: 'Código inválido o verificación expirada. Inicia sesión de nuevo.',
    });
  });

  it('código de 6 dígitos incorrecto -> 401', async () => {
    const admin = await registerCompany(app);
    await enrollTwoFactor(app, admin.email, admin.password);
    const login = await postLogin(app, admin.email, admin.password).expect(200);
    await request(app.getHttpServer())
      .post(`${API}/auth/login/2fa`)
      .send({ challengeToken: login.body.data.challengeToken, totpCode: '000000' })
      .expect(401);
  });

  it('EMPLOYEE entra directo, sin 2FA, y su token lleva employeeId', async () => {
    const admin = await registerCompany(app);
    const emp = await createEmployeeUser(prisma, admin.companyId);
    const res = await postLogin(app, emp.email, emp.password).expect(200);
    expect(res.body.data).toMatchObject({
      mfaRequired: false,
      user: { role: 'EMPLOYEE', companyId: admin.companyId, employeeId: emp.employeeId },
    });
    expect(res.headers['set-cookie']).toBeDefined();
    const me = await request(app.getHttpServer())
      .get(`${API}/auth/me`)
      .set(bearer(res.body.data.accessToken))
      .expect(200);
    expect(me.body.data).toMatchObject({ role: 'EMPLOYEE', twoFactorEnabled: false });
  });

  it('todos los fallos de credenciales/estado devuelven el MISMO 401 y cuerpo', async () => {
    const admin = await registerCompany(app);
    const pending = await createEmployeeUser(prisma, admin.companyId, { status: 'PENDING' });
    const inactive = await createEmployeeUser(prisma, admin.companyId, { status: 'INACTIVE' });
    const inactiveEmployee = await createEmployeeUser(prisma, admin.companyId, {
      employeeActive: false,
    });
    const other = await registerCompany(app);
    await prisma.company.update({ where: { id: other.companyId }, data: { isActive: false } });
    const noCompany = await prisma.user.create({
      data: {
        email: 'heredado@ejemplo.co',
        password: (await prisma.user.findUniqueOrThrow({ where: { id: pending.id } })).password,
        role: 'EMPLOYEE',
        status: 'ACTIVE',
      },
    });

    const attempts: [string, string][] = [
      [admin.email, 'Otra-Clave9'], // clave errónea
      ['no-existe@ejemplo.co', admin.password], // correo inexistente
      [pending.email, pending.password],
      [inactive.email, inactive.password],
      [inactiveEmployee.email, inactiveEmployee.password],
      [other.email, other.password], // empresa inactiva
      [noCompany.email, admin.password], // heredado sin companyId (B-18)
    ];
    const bodies: unknown[] = [];
    for (const [email, password] of attempts) {
      const res = await postLogin(app, email, password).expect(401);
      bodies.push(res.body);
    }
    for (const body of bodies) {
      expect(body).toEqual({ success: false, data: null, error: 'Credenciales inválidas' });
    }
  });

  it('el correo se normaliza (mayúsculas y espacios)', async () => {
    const admin = await registerCompany(app);
    const res = await postLogin(app, `  ${admin.email.toUpperCase()} `, admin.password).expect(200);
    expect(res.body.data.mfaEnrollmentRequired).toBe(true);
  });

  it('login rechaza campos no permitidos (pin, totpCode) y datos inválidos con 400', async () => {
    const admin = await registerCompany(app);
    const server = app.getHttpServer();
    await request(server)
      .post(`${API}/auth/login`)
      .send({ email: admin.email, password: admin.password, pin: '4821' })
      .expect(400);
    await request(server)
      .post(`${API}/auth/login`)
      .send({ email: admin.email, password: admin.password, totpCode: '123456' })
      .expect(400);
    await request(server)
      .post(`${API}/auth/login`)
      .send({ email: 'no-es-correo', password: 'x' })
      .expect(400);
    await request(server).post(`${API}/auth/login`).send({}).expect(400);
  });

  it('login/2fa exige exactamente uno de totpCode / recoveryCode', async () => {
    const admin = await registerCompany(app);
    await enrollTwoFactor(app, admin.email, admin.password);
    const login = await postLogin(app, admin.email, admin.password).expect(200);
    const challengeToken = login.body.data.challengeToken as string;
    const server = app.getHttpServer();
    const none = await request(server)
      .post(`${API}/auth/login/2fa`)
      .send({ challengeToken })
      .expect(400);
    expect(none.body.error).toContain('código de la app o un código de recuperación');
    await request(server)
      .post(`${API}/auth/login/2fa`)
      .send({ challengeToken, totpCode: '123456', recoveryCode: 'K7QF-3MZD-7TRA-PL2X' })
      .expect(400);
  });

  it('ninguna respuesta contiene claves sensibles', async () => {
    const admin = await registerCompany(app);
    const emp = await createEmployeeUser(prisma, admin.companyId);
    const responses = [
      (await postLogin(app, admin.email, admin.password)).body,
      (await postLogin(app, emp.email, emp.password)).body,
      (await postLogin(app, admin.email, 'mala-Clave1')).body,
    ];
    const { accessToken, secret } = await enrollTwoFactor(app, admin.email, admin.password);
    responses.push(
      (await request(app.getHttpServer()).get(`${API}/auth/me`).set(bearer(accessToken))).body,
      (await loginWithTotp(app, admin.email, admin.password, secret)).body,
    );
    for (const body of responses) {
      const keys = keysDeep(body).map((k) => k.toLowerCase());
      for (const forbidden of FORBIDDEN_KEYS) expect(keys).not.toContain(forbidden);
      expect(keys.filter((k) => k.startsWith('totpsecret'))).toEqual([]);
    }
  });
});
