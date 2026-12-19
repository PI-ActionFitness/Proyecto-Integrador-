import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../common/infrastructure/prisma/prisma.service.js';
import {
  FAILURE_WINDOW_S,
  LOCK_S,
  MAX_ACCOUNT_FAILURES,
  MAX_IP_FAILURES,
} from '../domain/auth-limits.js';
import { type AttemptKeys, LoginAttemptsRepository } from '../domain/login-attempts.repository.js';

const ONE_DAY_MS = 86_400_000;

const ipKey = (ip: string): string => `ip:${ip}`;
// Hash del correo normalizado: no se guardan correos en claro y cubre correos inexistentes (B-4).
const accountKey = (email: string): string =>
  `acct:${createHash('sha256').update(email.trim().toLowerCase()).digest('hex')}`;

/**
 * Contadores de fallos y bloqueos en PostgreSQL (ADR-003): compartidos entre instancias.
 * Con RATE_LIMIT_ENABLED=false (solo fuera de producción) no cuenta ni bloquea (B-2).
 */
@Injectable()
export class PrismaLoginAttemptsRepository extends LoginAttemptsRepository {
  private readonly enabled: boolean;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    super();
    this.enabled = config.get<boolean>('RATE_LIMIT_ENABLED') !== false;
  }

  async blockedForSeconds(keys: AttemptKeys, now: Date): Promise<number> {
    if (!this.enabled) return 0;
    const wanted = [ipKey(keys.ip), ...(keys.email ? [accountKey(keys.email)] : [])];
    const rows = await this.prisma.authRateLimit.findMany({
      where: { key: { in: wanted }, lockedUntil: { gt: now } },
      select: { lockedUntil: true },
    });
    let seconds = 0;
    for (const row of rows) {
      if (row.lockedUntil) {
        seconds = Math.max(seconds, Math.ceil((row.lockedUntil.getTime() - now.getTime()) / 1000));
      }
    }
    return seconds;
  }

  async recordFailure(keys: AttemptKeys, now: Date): Promise<boolean> {
    if (!this.enabled) return false;
    const results = [await this.bump(ipKey(keys.ip), MAX_IP_FAILURES, now)];
    if (keys.email)
      results.push(await this.bump(accountKey(keys.email), MAX_ACCOUNT_FAILURES, now));
    return results.some(Boolean);
  }

  async clearAccount(email: string, now: Date): Promise<void> {
    if (!this.enabled) return;
    await this.prisma.authRateLimit.deleteMany({
      where: {
        OR: [
          { key: accountKey(email) },
          { updatedAt: { lt: new Date(now.getTime() - ONE_DAY_MS) } },
        ],
      },
    });
  }

  /** Upsert atómico: suma 1 en la ventana vigente y, al llegar al máximo, bloquea y reinicia. Devuelve true si bloqueó ahora. */
  private async bump(key: string, max: number, now: Date): Promise<boolean> {
    const nowIso = now.toISOString();
    const cutoff = new Date(now.getTime() - FAILURE_WINDOW_S * 1000).toISOString();
    const until = new Date(now.getTime() + LOCK_S * 1000);
    // Fechas como texto ISO con cast a timestamp (UTC): sin depender de la zona horaria de la sesión.
    const rows = await this.prisma.$queryRaw<{ lockedUntil: Date | null }[]>`
      INSERT INTO "AuthRateLimit" AS t ("key", "failures", "windowStartedAt", "lockedUntil", "updatedAt")
      VALUES (${key}, 1, ${nowIso}::timestamp, NULL, ${nowIso}::timestamp)
      ON CONFLICT ("key") DO UPDATE SET
        "failures" = CASE
          WHEN (CASE WHEN t."windowStartedAt" < ${cutoff}::timestamp THEN 1 ELSE t."failures" + 1 END) >= ${max}::int THEN 0
          WHEN t."windowStartedAt" < ${cutoff}::timestamp THEN 1
          ELSE t."failures" + 1 END,
        "windowStartedAt" = CASE
          WHEN t."windowStartedAt" < ${cutoff}::timestamp THEN ${nowIso}::timestamp
          ELSE t."windowStartedAt" END,
        "lockedUntil" = CASE
          WHEN (CASE WHEN t."windowStartedAt" < ${cutoff}::timestamp THEN 1 ELSE t."failures" + 1 END) >= ${max}::int THEN ${until.toISOString()}::timestamp
          ELSE t."lockedUntil" END,
        "updatedAt" = ${nowIso}::timestamp
      WHERE t."lockedUntil" IS NULL OR t."lockedUntil" <= ${nowIso}::timestamp
      RETURNING "lockedUntil"`;
    const locked = rows[0]?.lockedUntil;
    return locked instanceof Date && locked.getTime() === until.getTime();
  }
}
