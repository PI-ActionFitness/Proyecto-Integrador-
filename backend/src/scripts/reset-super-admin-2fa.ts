/**
 * Quita el 2FA de un SUPER_ADMIN que perdió el autenticador y los códigos de recuperación
 * (HU-2.2 D-5 b). Revoca todas sus sesiones; su siguiente login vuelve al enrolamiento.
 *
 * Uso (tras `npm run build`):
 *   npm run reset-2fa:super-admin -- --email=admin@empresa.co --confirm
 * NO ejecutar contra la BD compartida con la app Next sin coordinación (B-15).
 */
import type { PrismaClient } from '../generated/prisma/client.js';
import { arg, createPrisma, hasFlag, isEntryPoint } from './cli.js';

export class ResetError extends Error {}

export async function resetSuperAdminTwoFactor(
  prisma: PrismaClient,
  emailInput: string,
): Promise<{ id: string }> {
  const email = emailInput.trim().toLowerCase();
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findFirst({
      where: { role: 'SUPER_ADMIN', email: { equals: email, mode: 'insensitive' } },
      select: { id: true },
    });
    if (!user) throw new ResetError('No existe un SUPER_ADMIN con ese correo');
    await tx.user.update({
      where: { id: user.id },
      data: {
        totpSecretEncrypted: null,
        totpEnabledAt: null,
        totpLastUsedStep: null,
        tokenVersion: { increment: 1 },
      },
    });
    await tx.recoveryCode.deleteMany({ where: { userId: user.id } });
    await tx.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.auditLog.create({
      data: {
        action: 'AUTH_2FA_RESET',
        userId: user.id,
        resource: `User:${user.id}`,
        companyId: null,
        newValues: { via: 'cli' },
      },
    });
    return user;
  });
}

async function main(): Promise<void> {
  const email = arg('email');
  if (!email) throw new ResetError('Falta --email=');
  if (!hasFlag('confirm')) throw new ResetError('Falta --confirm: sin él no se modifica nada');
  const prisma = createPrisma();
  try {
    await resetSuperAdminTwoFactor(prisma, email);
    console.log('2FA reiniciado. El SUPER_ADMIN deberá configurarlo de nuevo en su próximo login.');
  } finally {
    await prisma.$disconnect();
  }
}

if (isEntryPoint(import.meta.url)) {
  main().catch((e: unknown) => {
    console.error(e instanceof ResetError ? e.message : 'Error inesperado al reiniciar el 2FA');
    process.exitCode = 1;
  });
}
