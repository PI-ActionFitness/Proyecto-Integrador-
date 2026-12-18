import { Module } from '@nestjs/common';
import { DatabaseHealth } from './application/database-health.port.js';
import { PrismaDatabaseHealth } from './infrastructure/prisma-database-health.js';
import { HealthController } from './presentation/health.controller.js';

@Module({
  controllers: [HealthController],
  providers: [{ provide: DatabaseHealth, useClass: PrismaDatabaseHealth }],
})
export class HealthModule {}
