import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';

/** Cliente propio de los tests para consultar/limpiar la BD de pruebas. */
export function createTestPrisma(): PrismaClient {
  const adapter = new PrismaPg({ connectionString: process.env.TEST_DATABASE_URL });
  return new PrismaClient({ adapter });
}

export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "RefreshToken","RecoveryCode","AuthRateLimit","WorkLog","PayrollPeriod","AuditLog","AiAuditCache","User","Employee","Location","Company" CASCADE',
  );
}
