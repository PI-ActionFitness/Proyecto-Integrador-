import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '../../../../common/domain/role.js';
import type { RequestWithActor } from '../../../../common/presentation/current-actor.decorator.js';
import { IS_PUBLIC_KEY } from '../../../../common/presentation/public.decorator.js';
import { ROLES_KEY } from '../../../../common/presentation/roles.decorator.js';

/** Se ejecuta después del guard JWT. Sin @Roles() basta con estar autenticado. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC_KEY, targets)) return true;
    const required = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, targets);
    if (!required || required.length === 0) return true;

    const actor = context.switchToHttp().getRequest<RequestWithActor>().actor;
    if (!actor || !required.includes(actor.role)) {
      throw new ForbiddenException('No tienes permisos para realizar esta acción');
    }
    return true;
  }
}
