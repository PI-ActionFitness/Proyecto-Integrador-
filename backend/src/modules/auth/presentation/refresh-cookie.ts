import { ForbiddenException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';

export const REFRESH_COOKIE = 'nomiflex_rt';
const COOKIE_PATH = '/api/v1/auth';

export interface RefreshCookieConfig {
  secure: boolean;
  sameSite: 'lax' | 'strict' | 'none';
}

export function refreshCookieConfig(config: ConfigService): RefreshCookieConfig {
  return {
    secure: config.getOrThrow<boolean>('AUTH_COOKIE_SECURE'),
    sameSite: config.getOrThrow<'lax' | 'strict' | 'none'>('AUTH_COOKIE_SAMESITE'),
  };
}

const baseOptions = (cfg: RefreshCookieConfig): CookieOptions => ({
  httpOnly: true,
  secure: cfg.secure,
  sameSite: cfg.sameSite,
  path: COOKIE_PATH,
});

export function setRefreshCookie(
  res: Response,
  token: string,
  expiresAt: Date,
  cfg: RefreshCookieConfig,
): void {
  res.cookie(REFRESH_COOKIE, token, { ...baseOptions(cfg), expires: expiresAt });
}

export function clearRefreshCookie(res: Response, cfg: RefreshCookieConfig): void {
  res.clearCookie(REFRESH_COOKIE, baseOptions(cfg));
}

export function readRefreshCookie(req: Request): string | null {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const value = cookies?.[REFRESH_COOKIE];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/**
 * CSRF de refresh/logout con SameSite=None: si llega `Origin` debe estar en CORS_ORIGINS.
 * Sin `Origin` se admite (BFF de NextAuth, D-08).
 */
export function assertAllowedOrigin(req: Request, corsOrigins: readonly string[]): void {
  const origin = req.headers.origin;
  if (origin !== undefined && !corsOrigins.includes(origin)) {
    throw new ForbiddenException('Origen no permitido');
  }
}
