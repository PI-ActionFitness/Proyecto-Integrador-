import type { ConfigService } from '@nestjs/config';
import { describe, expect, it } from 'vitest';
import type { PrismaService } from '../../../common/infrastructure/prisma/prisma.service.js';
import { FAILURE_WINDOW_S, LOCK_S, MAX_ACCOUNT_FAILURES } from '../domain/auth-limits.js';
import { PrismaLoginAttemptsRepository } from './prisma-login-attempts.repository.js';

interface Row {
  key: string;
  failures: number;
  windowStartedAt: Date;
  lockedUntil: Date | null;
}

/** Tabla AuthRateLimit simulada en memoria: solo lo que usa el repositorio. */
function setup(enabled = true) {
  const rows = new Map<string, Row>();
  const prisma = {
    authRateLimit: {
      findUnique: async ({ where }: { where: { key: string } }) => rows.get(where.key) ?? null,
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { key: string };
        create: Row;
        update: Partial<Row>;
      }) => {
        const current = rows.get(where.key);
        const next = current ? { ...current, ...update } : { lockedUntil: null, ...create };
        rows.set(where.key, next);
        return next;
      },
      update: async ({
        where,
        data,
      }: {
        where: { key: string };
        data: { failures?: number | { increment: number }; lockedUntil?: Date };
      }) => {
        const current = rows.get(where.key);
        if (!current) throw new Error('fila inexistente');
        const failures =
          typeof data.failures === 'object'
            ? current.failures + data.failures.increment
            : (data.failures ?? current.failures);
        const next = { ...current, failures, lockedUntil: data.lockedUntil ?? current.lockedUntil };
        rows.set(where.key, next);
        return next;
      },
    },
  };
  const config = { get: () => enabled } as unknown as ConfigService;
  const repo = new PrismaLoginAttemptsRepository(prisma as unknown as PrismaService, config);
  return { rows, repo };
}

const T0 = new Date('2026-01-01T10:00:00.000Z');
const after = (seconds: number): Date => new Date(T0.getTime() + seconds * 1000);
const keys = { ip: '1.1.1.1', email: 'a@x.co' };
const accountRow = (rows: Map<string, Row>): Row => {
  const found = [...rows.values()].find((r) => r.key.startsWith('acct:'));
  if (!found) throw new Error('sin fila de cuenta');
  return found;
};

describe('PrismaLoginAttemptsRepository.recordFailure', () => {
  it('el primer fallo crea las filas con contador 1 y no bloquea', async () => {
    const { rows, repo } = setup();
    expect(await repo.recordFailure(keys, T0)).toBe(false);
    expect(rows.size).toBe(2);
    expect(accountRow(rows).failures).toBe(1);
  });

  it('el 5.º fallo de la cuenta bloquea 15 min y reinicia el contador a 0', async () => {
    const { rows, repo } = setup();
    for (let i = 1; i < MAX_ACCOUNT_FAILURES; i++) {
      expect(await repo.recordFailure(keys, after(i))).toBe(false);
    }
    expect(await repo.recordFailure(keys, after(5))).toBe(true);
    const row = accountRow(rows);
    expect(row.failures).toBe(0);
    expect(row.lockedUntil).toEqual(after(5 + LOCK_S));
  });

  it('con bloqueo vigente no se cuenta ni se vuelve a bloquear', async () => {
    const { rows, repo } = setup();
    for (let i = 0; i < MAX_ACCOUNT_FAILURES; i++) await repo.recordFailure(keys, after(i));
    const before = { ...accountRow(rows) };
    expect(await repo.recordFailure(keys, after(60))).toBe(false);
    expect(accountRow(rows)).toEqual(before);
  });

  it('pasado el bloqueo (y su ventana), el contador empieza de nuevo en 1', async () => {
    const { rows, repo } = setup();
    for (let i = 0; i < MAX_ACCOUNT_FAILURES; i++) await repo.recordFailure(keys, after(i));
    // el bloqueo terminó y la ventana (desde T0) también venció
    expect(await repo.recordFailure(keys, after(LOCK_S + 10))).toBe(false);
    expect(accountRow(rows).failures).toBe(1);
  });

  it('si la ventana de 15 min venció, el contador vuelve a 1 con ventana nueva', async () => {
    const { rows, repo } = setup();
    await repo.recordFailure(keys, T0);
    await repo.recordFailure(keys, after(10));
    expect(accountRow(rows).failures).toBe(2);
    const later = after(FAILURE_WINDOW_S + 1);
    expect(await repo.recordFailure(keys, later)).toBe(false);
    expect(accountRow(rows).failures).toBe(1);
    expect(accountRow(rows).windowStartedAt).toEqual(later);
  });

  it('sin correo solo cuenta la IP', async () => {
    const { rows, repo } = setup();
    await repo.recordFailure({ ip: '2.2.2.2' }, T0);
    expect([...rows.keys()]).toEqual(['ip:2.2.2.2']);
  });

  it('con RATE_LIMIT_ENABLED=false no cuenta ni bloquea', async () => {
    const { rows, repo } = setup(false);
    for (let i = 0; i < 10; i++) expect(await repo.recordFailure(keys, after(i))).toBe(false);
    expect(rows.size).toBe(0);
  });
});
