import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../../../../common/presentation/public.decorator.js';
import type { RequestWithActor } from '../../../../common/presentation/current-actor.decorator.js';
import { AuthenticateAccessTokenUseCase } from '../../application/authenticate-access-token.use-case.js';

/** Guard global: todo está protegido salvo lo marcado con @Public(). */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authenticate: AuthenticateAccessTokenUseCase,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<RequestWithActor>();
    const header = request.headers.authorization;
    const match = header ? /^Bearer (\S+)$/.exec(header) : null;
    if (!match?.[1]) throw new UnauthorizedException('No autenticado');

    // Los errores de dominio (401) los traduce el filtro global.
    request.actor = await this.authenticate.execute(match[1]);
    return true;
  }
}
