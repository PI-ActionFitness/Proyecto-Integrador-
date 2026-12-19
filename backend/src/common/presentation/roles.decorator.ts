import { SetMetadata } from '@nestjs/common';
import type { Role } from '../domain/role.js';

export const ROLES_KEY = 'roles';
/** Restringe una ruta a los roles indicados (sin él, basta con estar autenticado). */
export const Roles = (...roles: Role[]): MethodDecorator & ClassDecorator =>
  SetMetadata(ROLES_KEY, roles);
