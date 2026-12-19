import { Injectable } from '@nestjs/common';
import type { Actor } from '../../../common/application/actor.js';
import { AuthAuditLog } from '../domain/auth-audit-log.js';
import { AuthUserRepository } from '../domain/auth-user.repository.js';

@Injectable()
export class LogoutAllUseCase {
  constructor(
    private readonly users: AuthUserRepository,
    private readonly audit: AuthAuditLog,
  ) {}

  async execute(actor: Actor, ip: string): Promise<void> {
    await this.users.revokeAllSessions(actor.userId);
    await this.audit.record({
      action: 'AUTH_LOGOUT_ALL',
      userId: actor.userId,
      companyId: actor.companyId,
      ipAddress: ip,
    });
  }
}
