/**
 * Crea el PRIMER SUPER_ADMIN (HU-2.2 D-4, SEC-01). Sin valores por defecto: correo y contraseña son
 * obligatorios. Falla si ya existe cualquier SUPER_ADMIN o el correo está en uso. El 2FA se configura
 * en el primer login (flujo de enrolamiento).
 *
 * Uso (tras `npm run build`):
 *   npm run bootstrap:super-admin -- --email=admin@empresa.co      (la contraseña se pide oculta)
 *   BOOTSTRAP_SUPER_ADMIN_PASSWORD=... npm run bootstrap:super-admin -- --email=...
 * En NODE_ENV=production exige --confirm. NO ejecutar contra la BD compartida con la app Next (B-15).
 */
import type { PasswordHasher } from '../common/application/password-hasher.js';
import { isStrongPassword } from '../common/domain/password-policy.js';
import { BcryptPasswordHasher } from '../common/infrastructure/bcrypt-password-hasher.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { arg, createPrisma, hasFlag, isEntryPoint, promptHidden, promptLine } from './cli.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class BootstrapError extends Error {}

export async function bootstrapSuperAdmin(
  prisma: PrismaClient,
  input: { email: string; password: string },
  hasher: PasswordHasher = new BcryptPasswordHasher(),
): Promise<{ id: string; email: string }> {
  const email = input.email.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email) || email.length > 254) throw new BootstrapError('Correo inválido');
  if (!isStrongPassword(input.password)) {
    throw new BootstrapError(
      'La contraseña debe tener entre 10 y 64 caracteres (máx. 72 bytes) con mayúscula, minúscula y número',
    );
  }
  // bcrypt es lento: se hace antes de abrir la transacción.
  const password = await hasher.hash(input.password);

  // Serializable: dos ejecuciones simultáneas no pueden crear dos SUPER_ADMIN.
  return prisma.$transaction(
    async (tx) => {
      const existing = await tx.user.findFirst({
        where: {
          OR: [{ role: 'SUPER_ADMIN' }, { email: { equals: email, mode: 'insensitive' } }],
        },
        select: { id: true },
      });
      if (existing) throw new BootstrapError('Ya existe un SUPER_ADMIN o el correo está en uso');
      const user = await tx.user.create({
        data: {
          email,
          password,
          role: 'SUPER_ADMIN',
          status: 'ACTIVE',
          companyId: null,
          securityPin: null,
          tokenVersion: 0,
        },
        select: { id: true, email: true },
      });
      await tx.auditLog.create({
        data: {
          action: 'SUPER_ADMIN_BOOTSTRAP',
          userId: user.id,
          resource: `User:${user.id}`,
          companyId: null,
        },
      });
      return user;
    },
    { isolationLevel: 'Serializable' },
  );
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production' && !hasFlag('confirm')) {
    throw new BootstrapError('En producción debes pasar --confirm');
  }
  const interactive = process.stdin.isTTY;
  const email =
    arg('email') ??
    process.env.BOOTSTRAP_SUPER_ADMIN_EMAIL ??
    (interactive ? await promptLine('Correo del SUPER_ADMIN: ') : undefined);
  const password =
    process.env.BOOTSTRAP_SUPER_ADMIN_PASSWORD ??
    (interactive ? await promptHidden('Contraseña (no se muestra): ') : undefined);
  if (!email || !password) {
    throw new BootstrapError(
      'Faltan datos: pasa --email= y BOOTSTRAP_SUPER_ADMIN_PASSWORD o usa una terminal interactiva',
    );
  }
  const prisma = createPrisma();
  try {
    const user = await bootstrapSuperAdmin(prisma, { email, password });
    console.log(
      `SUPER_ADMIN creado: ${user.email}. Inicia sesión para configurar Google Authenticator.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (isEntryPoint(import.meta.url)) {
  main().catch((e: unknown) => {
    console.error(
      e instanceof BootstrapError ? e.message : 'Error inesperado al crear el SUPER_ADMIN',
    );
    process.exitCode = 1;
  });
}
