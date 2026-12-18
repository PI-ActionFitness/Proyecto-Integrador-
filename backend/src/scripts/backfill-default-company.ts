/**
 * Backfill idempotente: asigna una empresa (p. ej. Action Fitness) a las filas con companyId NULL
 * (ADR-002 §6, A-11). NO se ejecuta como parte de HU-01 ni de ninguna migración.
 *
 * Uso (tras `npm run build`):
 *   node dist/scripts/backfill-default-company.js --nit=900123456-8 --name="Razón social"          (simulación)
 *   node dist/scripts/backfill-default-company.js --nit=... --name="..." --confirm                  (aplica)
 * Lee DATABASE_URL del entorno. Nunca lo apuntes a la BD compartida sin aprobación explícita.
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { Nit } from '../modules/companies/domain/nit.js';

const TABLES = [
  'User',
  'Location',
  'Employee',
  'WorkLog',
  'PayrollPeriod',
  'AuditLog',
  'AiAuditCache',
] as const;

function arg(name: string): string | undefined {
  const prefix = `--${name}=`;
  return process.argv.find((a) => a.startsWith(prefix))?.slice(prefix.length);
}

async function main(): Promise<void> {
  const rawNit = arg('nit');
  const name = arg('name');
  const confirm = process.argv.includes('--confirm');
  const url = process.env.DATABASE_URL;
  if (!rawNit || !name || !url) {
    throw new Error('Faltan --nit, --name o DATABASE_URL');
  }
  const nit = Nit.parse(rawNit);
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    if (!confirm) {
      for (const t of TABLES) {
        const rows = await prisma.$queryRawUnsafe<{ n: bigint }[]>(
          `SELECT COUNT(*) AS n FROM "${t}" WHERE "companyId" IS NULL`,
        );
        console.log(`[simulación] ${t}: ${rows[0]?.n ?? 0} filas sin companyId`);
      }
      console.log('Sin --confirm no se modificó nada.');
      return;
    }
    await prisma.$transaction(async (tx) => {
      const company =
        (await tx.company.findUnique({ where: { nit: nit.base } })) ??
        (await tx.company.create({
          data: { name, nit: nit.base, verificationDigit: nit.verificationDigit },
        }));
      for (const t of TABLES) {
        const n = await tx.$executeRawUnsafe(
          `UPDATE "${t}" SET "companyId" = $1 WHERE "companyId" IS NULL`,
          company.id,
        );
        console.log(`${t}: ${n} filas actualizadas`);
      }
    });
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
