import { Injectable } from '@nestjs/common';
import type { Actor } from '../../../common/application/actor.js';
import { InvalidSessionError } from '../domain/auth-errors.js';
import { AuthUserRepository } from '../domain/auth-user.repository.js';
import { canLogIn } from '../domain/login-policy.js';
import { AuthTokens } from './auth-tokens.js';

/** Valida el access token y lo confirma contra la BD en cada petición (B-5): una consulta por PK. */
@Injectable()
export class AuthenticateAccessTokenUseCase {
  constructor(
    private readonly tokens: AuthTokens,
    private readonly users: AuthUserRepository,
  ) {}

  async execute(token: string): Promise<Actor> {
    const claims = await this.tokens.verifyAccess(token);
    if (!claims) throw new InvalidSessionError();
    const state = await this.users.findActorState(claims.sub);
    if (!state || state.tokenVersion !== claims.tv || !canLogIn(state)) {
      throw new InvalidSessionError();
    }
    // Rol y empresa salen de la BD (iguales a los claims si tv coincide).
    return {
      userId: state.id,
      role: state.role,
      companyId: state.companyId,
      employeeId: state.employeeId,
    };
  }
}
