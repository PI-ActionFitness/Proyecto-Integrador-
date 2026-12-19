import type { INestApplication } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { BootstrapError, bootstrapSuperAdmin } from '../src/scripts/bootstrap-super-admin.js';
import { ResetError, resetSuperAdminTwoFactor } from '../src/scripts/reset-super-admin-2fa.js';
import {
  enrollTwoFactor,
  postLogin,
  registerCompany,
  restoreClock,
  useFakeClock,
} from './helpers/auth-flow.js';
import { createTestApp, hasTestDb } from './helpers/create-test-app.js';
import { createTestPrisma, resetDatabase } from './helpers/test-prisma.js';

// B-15: el bootstrap se prueba solo contra nomiflex_test, nunca contra la BD compartida ni la de desarrollo.
describe.skipIf(!hasTestDb)('Scripts de SUPER_ADMIN (integración, BD de prueba)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  const input = { email: 'Super@Nomiflex.Test', password: 'Clave-Segura1' };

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

  it('bootstrap crea el SUPER_ADMIN sin empresa ni PIN, con hash y AuditLog', async () => {
    const created = await bootstrapSuperAdmin(prisma, input);
    expect(created.email).toBe('super@nomiflex.test');
    const user = await prisma.user.findUniqueOrThrow({ where: { id: created.id } });
    expect(user).toMatchObject({
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      companyId: null,
      securityPin: null,
      tokenVersion: 0,
      totpEnabledAt: null,
    });
    expect(await bcrypt.compare(input.password, user.password)).toBe(true);
    expect(bcrypt.getRounds(user.password)).toBe(12);
    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { action: 'SUPER_ADMIN_BOOTSTRAP' },
    });
    expect(audit).toMatchObject({ userId: created.id, companyId: null });
    expect(JSON.stringify(audit)).not.toContain(input.password);
  });

  it('segunda ejecución falla sin modificar nada (aunque cambie el correo)', async () => {
    await bootstrapSuperAdmin(prisma, input);
    await expect(
      bootstrapSuperAdmin(prisma, { email: 'otro@nomiflex.test', password: 'Clave-Segura1' }),
    ).rejects.toThrow('Ya existe un SUPER_ADMIN o el correo está en uso');
    expect(await prisma.user.count()).toBe(1);
    expect(await prisma.auditLog.count()).toBe(1);
  });

  it('correo ya usado por otro usuario (sin distinguir mayúsculas) -> falla', async () => {
    const admin = await registerCompany(app);
    await expect(
      bootstrapSuperAdmin(prisma, { email: admin.email.toUpperCase(), password: 'Clave-Segura1' }),
    ).rejects.toThrow(BootstrapError);
    expect(await prisma.user.count({ where: { role: 'SUPER_ADMIN' } })).toBe(0);
  });

  it.each([
    ['contraseña débil', { email: 'a@b.co', password: 'corta' }],
    ['sin número', { email: 'a@b.co', password: 'ClaveSegurisima' }],
    ['correo inválido', { email: 'no-es-correo', password: 'Clave-Segura1' }],
  ])('%s -> rechazado sin crear nada', async (_n, bad) => {
    await expect(bootstrapSuperAdmin(prisma, bad)).rejects.toThrow(BootstrapError);
    expect(await prisma.user.count()).toBe(0);
  });

  it('el SUPER_ADMIN del bootstrap inicia sesión por enrolamiento y la 2FA queda activa', async () => {
    await bootstrapSuperAdmin(prisma, input);
    const login = await postLogin(app, 'super@nomiflex.test', input.password).expect(200);
    expect(login.body.data.mfaEnrollmentRequired).toBe(true);
    const session = await enrollTwoFactor(app, 'super@nomiflex.test', input.password);
    expect(session.user).toMatchObject({ role: 'SUPER_ADMIN', companyId: null });
  });

  it('reset por CLI: el siguiente login vuelve al enrolamiento y queda auditado', async () => {
    const created = await bootstrapSuperAdmin(prisma, input);
    const session = await enrollTwoFactor(app, 'super@nomiflex.test', input.password);
    await resetSuperAdminTwoFactor(prisma, 'SUPER@nomiflex.test');

    const row = await prisma.user.findUniqueOrThrow({ where: { id: created.id } });
    expect(row).toMatchObject({
      totpSecretEncrypted: null,
      totpEnabledAt: null,
      totpLastUsedStep: null,
    });
    expect(await prisma.recoveryCode.count({ where: { userId: created.id } })).toBe(0);
    expect(session.cookie).toBeDefined();
    const login = await postLogin(app, 'super@nomiflex.test', input.password).expect(200);
    expect(login.body.data.mfaEnrollmentRequired).toBe(true);
    const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: 'AUTH_2FA_RESET' } });
    expect(audit).toMatchObject({ userId: created.id, newValues: { via: 'cli' } });
  });

  it('reset por CLI solo aplica a un SUPER_ADMIN existente (no a un ADMIN)', async () => {
    const admin = await registerCompany(app);
    await expect(resetSuperAdminTwoFactor(prisma, admin.email)).rejects.toThrow(ResetError);
    await expect(resetSuperAdminTwoFactor(prisma, 'nadie@nomiflex.test')).rejects.toThrow(
      ResetError,
    );
    expect(await prisma.auditLog.count({ where: { action: 'AUTH_2FA_RESET' } })).toBe(0);
  });
});
