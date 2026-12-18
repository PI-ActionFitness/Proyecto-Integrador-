import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/infrastructure/prisma/prisma.service.js';
import { DatabaseHealth } from '../application/database-health.port.js';

@Injectable()
export class PrismaDatabaseHealth extends DatabaseHealth {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async isUp(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }
}
