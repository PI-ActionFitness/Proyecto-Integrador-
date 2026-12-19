import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/infrastructure/prisma/prisma.service.js';
import { AuthAuditLog, type AuthAuditEvent } from '../domain/auth-audit-log.js';

@Injectable()
export class PrismaAuthAuditLog extends AuthAuditLog {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async record(event: AuthAuditEvent): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        action: event.action,
        userId: event.userId,
        resource: event.userId ? `User:${event.userId}` : 'Auth:login',
        companyId: event.companyId,
        ipAddress: event.ipAddress,
        ...(event.actorUserId ? { newValues: { actorUserId: event.actorUserId } } : {}),
      },
    });
  }
}
