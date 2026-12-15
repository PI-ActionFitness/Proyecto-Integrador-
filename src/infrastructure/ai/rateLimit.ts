interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

const buckets = new Map<string, RateLimitBucket>();

export const AUDIT_PERIOD_MAX_PER_HOUR = 5;
export const AUDIT_PERIOD_WINDOW_MS = 60 * 60 * 1000; // 1 hora

export const EXPLAIN_PAYSLIP_MAX_PER_DAY = 3;
export const EXPLAIN_PAYSLIP_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 horas

function consumeToken(
  key: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();

  if (buckets.size > 10000) {
    for (const [k, v] of buckets.entries()) {
      if (now > v.resetAt) buckets.delete(k);
    }
  }

  const existing = buckets.get(key);
  if (!existing || now > existing.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - 1),
      retryAfterSec: Math.ceil(windowMs / 1000),
    };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.count),
    retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

/**
 * Límite para /api/ai/audit-period: máximo 5 llamadas por hora por companyId.
 */
export function checkAuditPeriodRateLimit(companyId: string): RateLimitResult {
  return consumeToken(
    `ai:audit-period:${companyId}`,
    AUDIT_PERIOD_MAX_PER_HOUR,
    AUDIT_PERIOD_WINDOW_MS
  );
}

/**
 * Límite para /api/ai/explain-payslip: máximo 3 llamadas por día por employeeId.
 */
export function checkExplainPayslipRateLimit(employeeId: string): RateLimitResult {
  return consumeToken(
    `ai:explain-payslip:${employeeId}`,
    EXPLAIN_PAYSLIP_MAX_PER_DAY,
    EXPLAIN_PAYSLIP_WINDOW_MS
  );
}

/**
 * Limpia los contadores en memoria (útil para suites de pruebas).
 */
export function resetAiRateLimits(): void {
  buckets.clear();
}
