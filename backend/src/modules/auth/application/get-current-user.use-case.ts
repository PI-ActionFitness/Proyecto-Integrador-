import { Injectable } from '@nestjs/common';
import type { Actor } from '../../../common/application/actor.js';
import { InvalidSessionError } from '../domain/auth-errors.js';
import { AuthUserRepository } from '../domain/auth-user.repository.js';
import { type AuthUserView, toUserView } from './session-issuer.service.js';

export interface CurrentUser extends AuthUserView {
  recoveryCodesRemaining: number;
}

@Injectable()
export class GetCurrentUserUseCase {
  constructor(private readonly users: AuthUserRepository) {}

  async execute(actor: Actor): Promise<CurrentUser> {
    const state = await this.users.findActorState(actor.userId);
    if (!state) throw new InvalidSessionError();
    const recoveryCodesRemaining = await this.users.countUnusedRecoveryCodes(actor.userId);
    return { ...toUserView(state), recoveryCodesRemaining };
  }
}
