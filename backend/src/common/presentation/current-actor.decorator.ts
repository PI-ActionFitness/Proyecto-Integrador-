import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import type { Actor } from '../application/actor.js';

export type RequestWithActor = Request & { actor?: Actor };

/** Actor puesto por el guard JWT. Si falta (ruta @Public() que lo use por error) responde 401. */
export const CurrentActor = createParamDecorator((_data: unknown, ctx: ExecutionContext): Actor => {
  const actor = ctx.switchToHttp().getRequest<RequestWithActor>().actor;
  if (!actor) throw new UnauthorizedException('No autenticado');
  return actor;
});
