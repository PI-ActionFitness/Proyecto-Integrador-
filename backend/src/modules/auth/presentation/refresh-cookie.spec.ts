import { ForbiddenException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import {
  assertAllowedOrigin,
  clearRefreshCookie,
  readRefreshCookie,
  REFRESH_COOKIE,
  setRefreshCookie,
} from './refresh-cookie.js';

const cfg = { secure: true, sameSite: 'lax' as const };

describe('refresh-cookie', () => {
  it('set: httpOnly, path /api/v1/auth, sameSite, secure y expires', () => {
    const res = { cookie: vi.fn() } as unknown as Response;
    const expires = new Date('2026-12-25T00:00:00Z');
    setRefreshCookie(res, 'tok', expires, cfg);
    expect(res.cookie).toHaveBeenCalledWith(REFRESH_COOKIE, 'tok', {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/api/v1/auth',
      expires,
    });
  });

  it('clear usa las mismas opciones de path y flags', () => {
    const res = { clearCookie: vi.fn() } as unknown as Response;
    clearRefreshCookie(res, { secure: false, sameSite: 'none' });
    expect(res.clearCookie).toHaveBeenCalledWith(REFRESH_COOKIE, {
      httpOnly: true,
      secure: false,
      sameSite: 'none',
      path: '/api/v1/auth',
    });
  });

  it('read devuelve la cookie o null', () => {
    expect(readRefreshCookie({ cookies: { [REFRESH_COOKIE]: 'abc' } } as unknown as Request)).toBe(
      'abc',
    );
    expect(readRefreshCookie({ cookies: {} } as unknown as Request)).toBeNull();
    expect(readRefreshCookie({} as unknown as Request)).toBeNull();
  });

  it('Origin permitido, ausente o ajeno', () => {
    const req = (origin?: string) => ({ headers: { origin } }) as unknown as Request;
    const allowed = ['http://localhost:3000'];
    expect(() => assertAllowedOrigin(req('http://localhost:3000'), allowed)).not.toThrow();
    expect(() => assertAllowedOrigin(req(undefined), allowed)).not.toThrow();
    expect(() => assertAllowedOrigin(req('http://evil.example'), allowed)).toThrow(
      ForbiddenException,
    );
  });
});
