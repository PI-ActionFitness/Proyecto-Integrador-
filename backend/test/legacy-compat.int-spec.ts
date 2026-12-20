import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { hasTestDb } from './helpers/create-test-app.js';
import { createTestPrisma, resetDatabase } from './helpers/test-prisma.js';

// Simula los INSERT de la app Next, que no conoce companyId (D-07).
describe.skipIf(!hasTestDb)('Compatibilidad con la app Next (integración)', () => {
  let prisma: PrismaClient;
  beforeAll(() => {
    prisma = createTestPrisma();
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });
  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  it("INSERT sin companyId: 6 tablas quedan en NULL y Location en 'default' (ADR-004)", async () => {
    const sql = [
      `INSERT INTO "Location"("id","name","costCenterCode","updatedAt") VALUES ('l1','CC Viva','075',now())`,
      `INSERT INTO "Employee"("id","name","baseSalary","updatedAt") VALUES ('e1','Ana',1300000,now())`,
      `INSERT INTO "User"("id","email","password","updatedAt") VALUES ('u1','legacy@x.co','$2b$x',now())`,
      `INSERT INTO "WorkLog"("id","employeeId","date","shiftType","startTime1","endTime1","authorizedBy","hoursWorked","totalPayment","updatedAt") VALUES ('w1','e1',now(),'AM','06:00','14:00','x',8,1000,now())`,
      `INSERT INTO "PayrollPeriod"("id","periodCode","year","month","periodType","updatedAt") VALUES ('p1','2026-12-Q1',2026,12,'Q1',now())`,
      `INSERT INTO "AuditLog"("id","action","resource") VALUES ('a1','X','Y:1')`,
      `INSERT INTO "AiAuditCache"("id","cacheKey","kind","inputHash","payload","updatedAt") VALUES ('c1','k','audit','h','{}',now())`,
    ];
    for (const s of sql) await prisma.$executeRawUnsafe(s);
    for (const t of ['User', 'Employee', 'WorkLog', 'PayrollPeriod', 'AuditLog', 'AiAuditCache']) {
      const rows = await prisma.$queryRawUnsafe<{ companyId: string | null }[]>(
        `SELECT "companyId" FROM "${t}"`,
      );
      expect(rows).toHaveLength(1);
      expect(rows[0]?.companyId).toBeNull();
    }
    // Location: el frontend (1_) la deja en 'default' e isActive = true, sin FK a Company.
    const loc = await prisma.$queryRawUnsafe<{ companyId: string; isActive: boolean }[]>(
      `SELECT "companyId","isActive" FROM "Location"`,
    );
    expect(loc).toEqual([{ companyId: 'default', isActive: true }]);
  });

  it('ADR-004: INSERT en WorkLog y User al estilo Next -> isExtraDay y mustChangePassword en false', async () => {
    await prisma.$executeRawUnsafe(
      `INSERT INTO "Employee"("id","name","baseSalary","updatedAt") VALUES ('e9','Ana',1300000,now())`,
    );
    await prisma.$executeRawUnsafe(
      `INSERT INTO "WorkLog"("id","employeeId","date","shiftType","startTime1","endTime1","authorizedBy","hoursWorked","totalPayment","updatedAt") VALUES ('w9','e9',now(),'AM','06:00','14:00','x',8,1000,now())`,
    );
    await prisma.$executeRawUnsafe(
      `INSERT INTO "User"("id","email","password","updatedAt") VALUES ('u9','next9@x.co','$2b$x',now())`,
    );
    const w = await prisma.$queryRawUnsafe<{ isExtraDay: boolean }[]>(
      `SELECT "isExtraDay" FROM "WorkLog"`,
    );
    const u = await prisma.$queryRawUnsafe<{ mustChangePassword: boolean }[]>(
      `SELECT "mustChangePassword" FROM "User"`,
    );
    expect(w).toEqual([{ isExtraDay: false }]);
    expect(u).toEqual([{ mustChangePassword: false }]);
  });

  it('borrar una Company con filas asociadas falla por FK (Restrict)', async () => {
    const c = await prisma.company.create({
      data: { name: 'X', nit: '900123456', verificationDigit: 8 },
    });
    await prisma.employee.create({
      data: { name: 'Ana', baseSalary: 1300000, companyId: c.id },
    });
    await expect(prisma.company.delete({ where: { id: c.id } })).rejects.toThrow();
  });

  it('HU-2.2: un INSERT en User al estilo Next obtiene tokenVersion 0 y 2FA nulo', async () => {
    await prisma.$executeRawUnsafe(
      `INSERT INTO "User"("id","email","password","updatedAt") VALUES ('u2','next@x.co','$2b$x',now())`,
    );
    const rows = await prisma.$queryRawUnsafe<
      { tokenVersion: number; totpEnabledAt: Date | null; totpSecretEncrypted: string | null }[]
    >(`SELECT "tokenVersion","totpEnabledAt","totpSecretEncrypted" FROM "User" WHERE "id" = 'u2'`);
    expect(rows[0]).toEqual({ tokenVersion: 0, totpEnabledAt: null, totpSecretEncrypted: null });
  });

  it('HU-2.2: borrar un User borra en cascada sus refresh tokens y códigos de recuperación', async () => {
    const user = await prisma.user.create({
      data: { email: 'casc@x.co', password: 'h' },
    });
    await prisma.refreshToken.create({
      data: { userId: user.id, familyId: 'f', tokenHash: 'h1', expiresAt: new Date() },
    });
    await prisma.recoveryCode.create({ data: { userId: user.id, codeHash: 'c1' } });
    await prisma.user.delete({ where: { id: user.id } });
    expect(await prisma.refreshToken.count()).toBe(0);
    expect(await prisma.recoveryCode.count()).toBe(0);
  });
});
