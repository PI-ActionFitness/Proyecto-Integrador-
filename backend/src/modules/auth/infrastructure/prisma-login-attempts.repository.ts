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

  /**
   * Suma un fallo a la clave y, si llega al máximo, la bloquea. Devuelve true si bloqueó ahora.
   * Pasos: 1) si ya está bloqueada no se toca; 2) si no hay fila o la ventana de 15 min venció,
   * se empieza de nuevo en 1; 3) si no, se suma 1; 4) si se alcanza el máximo, se bloquea.
   *
   * Única carrera que queda: si dos peticiones llegan a la vez justo cuando se crea la fila o vence
   * la ventana, ambas pueden dejar el contador en 1. El efecto es como mucho un fallo menos contado; se acepta por simple.
   */
  private async bump(key: string, max: number, now: Date): Promise<boolean> {
    const row = await this.prisma.authRateLimit.findUnique({ where: { key } });

    // 1) Bloqueo vigente: no se cuenta nada más.
    if (row?.lockedUntil && row.lockedUntil > now) return false;

    const windowLimit = new Date(now.getTime() - FAILURE_WINDOW_S * 1000);
    const windowExpired = !row || row.windowStartedAt < windowLimit;

    let failures: number;
    if (windowExpired) {
      // 2) Primera vez o ventana vencida: contador nuevo en 1.
      const fresh = { failures: 1, windowStartedAt: now };
      const saved = await this.prisma.authRateLimit.upsert({
        where: { key },
        create: { key, ...fresh },
        update: fresh,
      });
      failures = saved.failures;
    } else {
      // 3) Ventana vigente: `increment` hace "failures = failures + 1" dentro de la BD, de forma
      // atómica; así dos fallos simultáneos no se pisan ni se pierden.
      const saved = await this.prisma.authRateLimit.update({
        where: { key },
        data: { failures: { increment: 1 } },
      });
      failures = saved.failures;
    }

    // 4) Llegó al máximo: se bloquea 15 min y el contador vuelve a 0.
    if (failures >= max) {
      await this.prisma.authRateLimit.update({
        where: { key },
        data: { lockedUntil: new Date(now.getTime() + LOCK_S * 1000), failures: 0 },
      });
      return true;
    }
    return false;
  }
}
