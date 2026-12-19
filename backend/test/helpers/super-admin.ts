import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { BcryptPasswordHasher } from '../../src/common/infrastructure/bcrypt-password-hasher.js';
import { PASSWORD } from './auth-flow.js';

let counter = 0;

/** SUPER_ADMIN en la BD de prueba, sin pasar por el script de bootstrap (B-15). */
export async function createSuperAdmin(
  prisma: PrismaClient,
  password: string = PASSWORD,
): Promise<{ id: string; email: string; password: string }> {
  counter += 1;
  const email = `super${counter}@nomiflex.test`;
  const user = await prisma.user.create({
    data: {
      email,
      password: await new BcryptPasswordHasher().hash(password),
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      companyId: null,
    },
    select: { id: true },
  });
  return { id: user.id, email, password };
}

/** EMPLOYEE con su Employee vinculado (la app de HU-04 aún no crea usuarios). */
export async function createEmployeeUser(
  prisma: PrismaClient,
  companyId: string,
  over: { status?: 'ACTIVE' | 'PENDING' | 'INACTIVE'; employeeActive?: boolean } = {},
): Promise<{ id: string; email: string; password: string; employeeId: string }> {
  counter += 1;
  const email = `empleado${counter}@ejemplo.co`;
  const employee = await prisma.employee.create({
    data: {
      name: `Empleado ${counter}`,
      baseSalary: 1_300_000,
      companyId,
      isActive: over.employeeActive ?? true,
    },
    select: { id: true },
  });
  const user = await prisma.user.create({
    data: {
      email,
      password: await new BcryptPasswordHasher().hash(PASSWORD),
      role: 'EMPLOYEE',
      status: over.status ?? 'ACTIVE',
      companyId,
      employeeId: employee.id,
    },
    select: { id: true },
  });
  return { id: user.id, email, password: PASSWORD, employeeId: employee.id };
}
