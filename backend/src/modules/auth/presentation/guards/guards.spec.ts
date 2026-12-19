import { type ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import type { Actor } from '../../../../common/application/actor.js';
import { Public } from '../../../../common/presentation/public.decorator.js';
import { Roles } from '../../../../common/presentation/roles.decorator.js';
import type { AuthenticateAccessTokenUseCase } from '../../application/authenticate-access-token.use-case.js';
import { InvalidSessionError } from '../../domain/auth-errors.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { RolesGuard } from './roles.guard.js';

class Handlers {
  open(): void {}
  closed(): void {}
  adminOnly(): void {}
}
Public()(Handlers.prototype, 'open', Object.getOwnPropertyDescriptor(Handlers.prototype, 'open')!);
Roles('SUPER_ADMIN')(
  Handlers.prototype,
  'adminOnly',
  Object.getOwnPropertyDescriptor(Handlers.prototype, 'adminOnly')!,
);

function context(handler: keyof Handlers, request: Record<string, unknown>): ExecutionContext {
  return {
    getHandler: () => Handlers.prototype[handler],
    getClass: () => Handlers,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

const actor: Actor = { userId: 'u1', role: 'ADMIN', companyId: 'c1', employeeId: null };

describe('JwtAuthGuard', () => {
  const authenticate = { execute: vi.fn() };
  const guard = new JwtAuthGuard(
    new Reflector(),
    authenticate as unknown as AuthenticateAccessTokenUseCase,
  );

  it('@Public() deja pasar sin cabecera', async () => {
    expect(await guard.canActivate(context('open', { headers: {} }))).toBe(true);
    expect(authenticate.execute).not.toHaveBeenCalled();
  });

  it('sin cabecera o con esquema distinto de Bearer -> 401', async () => {
    await expect(guard.canActivate(context('closed', { headers: {} }))).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(
      guard.canActivate(context('closed', { headers: { authorization: 'Basic abc' } })),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('token válido: pone el actor en la petición', async () => {
    authenticate.execute.mockResolvedValue(actor);
    const request: Record<string, unknown> = { headers: { authorization: 'Bearer abc.def' } };
    expect(await guard.canActivate(context('closed', request))).toBe(true);
    expect(authenticate.execute).toHaveBeenCalledWith('abc.def');
    expect(request.actor).toBe(actor);
  });

  it('token rechazado por el caso de uso: propaga el error de dominio (401)', async () => {
    authenticate.execute.mockRejectedValue(new InvalidSessionError());
    await expect(
      guard.canActivate(context('closed', { headers: { authorization: 'Bearer x' } })),
    ).rejects.toThrow(InvalidSessionError);
  });
});

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  it('sin @Roles() basta con estar autenticado', () => {
    expect(guard.canActivate(context('closed', { actor }))).toBe(true);
  });
  it('@Public() no exige rol', () => {
    expect(guard.canActivate(context('open', {}))).toBe(true);
  });
  it('rol fuera de @Roles() -> 403', () => {
    expect(() => guard.canActivate(context('adminOnly', { actor }))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(context('adminOnly', {}))).toThrow(ForbiddenException);
  });
  it('rol permitido pasa', () => {
    expect(
      guard.canActivate(context('adminOnly', { actor: { ...actor, role: 'SUPER_ADMIN' } })),
    ).toBe(true);
  });
});
