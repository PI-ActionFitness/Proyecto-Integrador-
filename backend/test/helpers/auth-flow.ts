import type { INestApplication } from '@nestjs/common';
import { generate } from 'otplib';
import request from 'supertest';
import { vi } from 'vitest';
import { validPayload } from './register-payload.js';

export const API = '/api/v1';
export const PASSWORD = 'Clave-Segura1';

/**
 * Las pruebas de 2FA necesitan un código de un paso NUEVO cada vez (anti-replay). En vez de esperar 30 s
 * se adelanta el reloj falso (solo `Date`) un paso. Llamar a `useFakeClock()` en beforeAll del archivo.
 */
export function useFakeClock(): void {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date() });
}

export function restoreClock(): void {
  vi.useRealTimers();
}

export function advanceSeconds(seconds: number): void {
  vi.setSystemTime(Date.now() + seconds * 1000);
}

/** Código TOTP de un paso nuevo (adelanta el reloj 30 s). */
export async function freshTotp(secret: string): Promise<string> {
  advanceSeconds(30);
  return generate({ secret });
}

export interface RegisteredAdmin {
  email: string;
  password: string;
  companyId: string;
  adminId: string;
}

export async function registerCompany(
  app: INestApplication,
  headers: Record<string, string> = {},
): Promise<RegisteredAdmin> {
  const payload = validPayload();
  const res = await request(app.getHttpServer())
    .post(`${API}/companies/register`)
    .set(headers)
    .send(payload)
    .expect(201);
  return {
    email: String(payload.admin.email).toLowerCase(),
    password: String(payload.admin.password),
    companyId: res.body.data.company.id as string,
    adminId: res.body.data.admin.id as string,
  };
}

export function postLogin(
  app: INestApplication,
  email: string,
  password: string,
  headers: Record<string, string> = {},
): request.Test {
  return request(app.getHttpServer())
    .post(`${API}/auth/login`)
    .set(headers)
    .send({ email, password });
}

/** Valor `nomiflex_rt=...` listo para la cabecera Cookie. */
export function refreshCookieOf(res: request.Response): string {
  const raw = res.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = raw?.find((c) => c.startsWith('nomiflex_rt='));
  if (!cookie) throw new Error('La respuesta no trae la cookie nomiflex_rt');
  return cookie.split(';')[0] as string;
}

export interface Enrolled {
  accessToken: string;
  cookie: string;
  recoveryCodes: string[];
  secret: string;
  user: { id: string; role: string; companyId: string | null };
}

/** Flujo completo: login -> enrolamiento -> verify-setup. Devuelve la sesión y el secreto TOTP. */
export async function enrollTwoFactor(
  app: INestApplication,
  email: string,
  password: string,
  headers: Record<string, string> = {},
): Promise<Enrolled> {
  const server = app.getHttpServer();
  const login = await postLogin(app, email, password, headers).expect(200);
  const enrollmentToken = login.body.data.enrollmentToken as string;
  const setup = await request(server)
    .post(`${API}/auth/2fa/setup`)
    .set(headers)
    .send({ enrollmentToken })
    .expect(200);
  const secret = String(setup.body.data.manualEntryKey).replace(/\s/g, '');
  const verify = await request(server)
    .post(`${API}/auth/2fa/verify-setup`)
    .set(headers)
    .send({ enrollmentToken, totpCode: await freshTotp(secret) })
    .expect(200);
  return {
    accessToken: verify.body.data.accessToken as string,
    cookie: refreshCookieOf(verify),
    recoveryCodes: verify.body.data.recoveryCodes as string[],
    secret,
    user: verify.body.data.user as Enrolled['user'],
  };
}

/** login + login/2fa con un código nuevo. */
export async function loginWithTotp(
  app: INestApplication,
  email: string,
  password: string,
  secret: string,
  headers: Record<string, string> = {},
): Promise<{ accessToken: string; cookie: string; body: request.Response['body'] }> {
  const login = await postLogin(app, email, password, headers).expect(200);
  const res = await request(app.getHttpServer())
    .post(`${API}/auth/login/2fa`)
    .set(headers)
    .send({ challengeToken: login.body.data.challengeToken, totpCode: await freshTotp(secret) })
    .expect(200);
  return {
    accessToken: res.body.data.accessToken as string,
    cookie: refreshCookieOf(res),
    body: res.body,
  };
}

export function bearer(accessToken: string): Record<string, string> {
  return { Authorization: `Bearer ${accessToken}` };
}

/** Todas las claves de un JSON, a cualquier profundidad. */
export function keysDeep(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) value.forEach((v) => keysDeep(v, out));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      out.push(k);
      keysDeep(v, out);
    }
  }
  return out;
}
