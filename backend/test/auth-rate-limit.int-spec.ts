import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import {
  advanceSeconds,
  API,
  enrollTwoFactor,
  freshTotp,
  postLogin,
  registerCompany,
  restoreClock,
  useFakeClock,
} from './helpers/auth-flow.js';
import { createTestApp, hasTestDb } from './helpers/create-test-app.js';
import { createEmployeeUser } from './helpers/super-admin.js';
import { createTestPrisma, resetDatabase } from './helpers/test-prisma.js';

// Debe fijarse antes de importar AppModule: ConfigModule copia process.env al cargarse.
vi.hoisted(() => {
  process.env.RATE_LIMIT_ENABLED = 'true';
  process.env.TRUST_PROXY = '1';
});

const BAD = 'Mala-Clave9';
let ipCounter = 0;
/** Cada escenario usa su propia IP (X-Forwarded-For) para separar el contador de IP del de cuenta. */
const newIp = (): Record<string, string> => ({ 'X-Forwarded-For': `10.9.0.${++ipCounter}` });

describe.skipIf(!hasTestDb)('Rate limit y bloqueo de login (integración)', () => {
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

  it('5 claves erróneas -> el 6.º intento es 429 con Retry-After ~900 aunque la clave sea correcta', async () => {
    const admin = await registerCompany(app, newIp());
    const emp = await createEmployeeUser(prisma, admin.companyId);
    const ip = newIp();
    for (let i = 0; i < 5; i++) await postLogin(app, emp.email, BAD, ip).expect(401);
    const res = await postLogin(app, emp.email, emp.password, ip).expect(429);
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(890);
    expect(Number(res.headers['retry-after'])).toBeLessThanOrEqual(900);
    expect(res.body).toEqual({
      success: false,
      data: null,
      error: 'Demasiados intentos fallidos. Intenta de nuevo en 15 minutos.',
    });
    expect(await prisma.auditLog.count({ where: { action: 'AUTH_LOCKED' } })).toBe(1);
  });

  it('la cuenta bloqueada vuelve a entrar al pasar los 15 minutos', async () => {
    const admin = await registerCompany(app, newIp());
    const emp = await createEmployeeUser(prisma, admin.companyId);
    const ip = newIp();
    for (let i = 0; i < 5; i++) await postLogin(app, emp.email, BAD, ip).expect(401);
    await postLogin(app, emp.email, emp.password, ip).expect(429);
    advanceSeconds(901);
    await postLogin(app, emp.email, emp.password, ip).expect(200);
  });

  it('correo inexistente: también 429 al 6.º intento (sin enumeración)', async () => {
    const ip = newIp();
    for (let i = 0; i < 5; i++) await postLogin(app, 'fantasma@ejemplo.co', BAD, ip).expect(401);
    await postLogin(app, 'fantasma@ejemplo.co', BAD, ip).expect(429);
  });

  it('fallos de TOTP en login/2fa cuentan para la misma cuenta', async () => {
    const admin = await registerCompany(app, newIp());
    const ip = newIp();
    const { secret } = await enrollTwoFactor(app, admin.email, admin.password, ip);
    const login = await postLogin(app, admin.email, admin.password, ip).expect(200);
    const challengeToken = login.body.data.challengeToken as string;
    for (let i = 0; i < 5; i++) {
      await request(server())
        .post(`${API}/auth/login/2fa`)
        .set(ip)
        .send({ challengeToken, totpCode: '000000' })
        .expect(401);
    }
    await request(server())
      .post(`${API}/auth/login/2fa`)
      .set(ip)
      .send({ challengeToken, totpCode: await freshTotp(secret) })
      .expect(429);
    // el bloqueo de cuenta también frena un nuevo login con la contraseña correcta
    await postLogin(app, admin.email, admin.password, ip).expect(429);
  });

  it('un login completo limpia el contador de la cuenta', async () => {
    const admin = await registerCompany(app, newIp());
    const emp = await createEmployeeUser(prisma, admin.companyId);
    const ip = newIp();
    for (let i = 0; i < 4; i++) await postLogin(app, emp.email, BAD, ip).expect(401);
    await postLogin(app, emp.email, emp.password, ip).expect(200);
    for (let i = 0; i < 4; i++) await postLogin(app, emp.email, BAD, ip).expect(401);
    // sin limpieza serían 8 fallos acumulados y la cuenta ya estaría bloqueada
    await postLogin(app, emp.email, emp.password, ip).expect(200);
  });

  it('con 2FA, la contraseña correcta NO reinicia el contador de intentos de TOTP (B-4)', async () => {
    const admin = await registerCompany(app, newIp());
    const ip = newIp();
    await enrollTwoFactor(app, admin.email, admin.password, ip);
    for (let i = 0; i < 3; i++) {
      const login = await postLogin(app, admin.email, admin.password, ip).expect(200);
      await request(server())
        .post(`${API}/auth/login/2fa`)
        .set(ip)
        .send({ challengeToken: login.body.data.challengeToken, totpCode: '000000' })
        .expect(401);
    }
    // 2 fallos más completan 5 aunque hubo logins con contraseña correcta entre medio
    for (let i = 0; i < 2; i++) {
      const login = await postLogin(app, admin.email, admin.password, ip).expect(200);
      await request(server())
        .post(`${API}/auth/login/2fa`)
        .set(ip)
        .send({ challengeToken: login.body.data.challengeToken, totpCode: '000000' })
        .expect(401);
    }
    await postLogin(app, admin.email, admin.password, ip).expect(429);
  });

  it('20 fallos con correos distintos desde la misma IP -> la IP queda bloqueada (B-3)', async () => {
    const admin = await registerCompany(app, newIp());
    const emp = await createEmployeeUser(prisma, admin.companyId);
    const ip = newIp();
    for (let i = 0; i < 20; i++) {
      await postLogin(app, `fantasma${i}@ejemplo.co`, BAD, ip).expect(401);
    }
    advanceSeconds(61); // el limitador en memoria (20/min) ya no interviene: solo el bloqueo de BD
    const res = await postLogin(app, emp.email, emp.password, ip).expect(429);
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(800);
    expect(res.body.error).toContain('Demasiados intentos fallidos');
    // otra IP sigue entrando con la misma cuenta
    await postLogin(app, emp.email, emp.password, newIp()).expect(200);
    const row = await prisma.authRateLimit.findUniqueOrThrow({
      where: { key: `ip:10.9.0.${ipCounter - 1}` },
    });
    expect(row.lockedUntil).not.toBeNull();
  });

  it('cuenta A bloqueada desde la IP 1 y la cuenta B entra desde la IP 2 (aislamiento)', async () => {
    const adminA = await registerCompany(app, newIp());
    const adminB = await registerCompany(app, newIp());
    const empA = await createEmployeeUser(prisma, adminA.companyId);
    const empB = await createEmployeeUser(prisma, adminB.companyId);
    const ip1 = newIp();
    for (let i = 0; i < 5; i++) await postLogin(app, empA.email, BAD, ip1).expect(401);
    await postLogin(app, empA.email, empA.password, newIp()).expect(429);
    await postLogin(app, empB.email, empB.password, newIp()).expect(200);
  });

  it('no se guardan correos ni contraseñas en AuthRateLimit (claves hasheadas)', async () => {
    const ip = newIp();
    await postLogin(app, 'secreto@ejemplo.co', BAD, ip).expect(401);
    const rows = await prisma.authRateLimit.findMany();
    expect(rows.length).toBeGreaterThanOrEqual(2);
    for (const r of rows) {
      expect(r.key).toMatch(/^(ip:[0-9.]+|acct:[0-9a-f]{64})$/);
      expect(r.key).not.toContain('secreto');
    }
    const audit = await prisma.auditLog.findMany({ where: { action: 'AUTH_LOGIN_FAILED' } });
    expect(JSON.stringify(audit)).not.toContain('secreto@');
    expect(JSON.stringify(audit)).not.toContain(BAD);
  });
});
