import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.validation.js';

const base = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/x',
  CORS_ORIGINS: 'http://localhost:3000',
  JWT_ACCESS_SECRET: 'a'.repeat(40),
  JWT_MFA_SECRET: 'b'.repeat(40),
  TOTP_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
};

describe('validateEnv', () => {
  it('aplica valores por defecto', () => {
    const env = validateEnv(base);
    expect(env).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3001,
      RATE_LIMIT_ENABLED: true,
      SWAGGER_ENABLED: true,
      TOTP_ENCRYPTION_KEY_VERSION: 1,
      AUTH_COOKIE_SECURE: true,
      AUTH_COOKIE_SAMESITE: 'lax',
      TRUST_PROXY: 0,
    });
  });
  it('Swagger desactivado por defecto en producción', () => {
    expect(validateEnv({ ...base, NODE_ENV: 'production' }).SWAGGER_ENABLED).toBe(false);
  });
  it('falta DATABASE_URL -> error', () => {
    expect(() => validateEnv({ ...base, DATABASE_URL: undefined })).toThrow(
      /Variables de entorno inválidas/,
    );
  });
  it('CORS_ORIGINS con * -> error', () => {
    expect(() => validateEnv({ ...base, CORS_ORIGINS: '*' })).toThrow(/CORS_ORIGINS/);
    expect(() => validateEnv({ ...base, CORS_ORIGINS: 'http://a.com,*' })).toThrow(/CORS_ORIGINS/);
  });
  it('acepta varios orígenes', () => {
    expect(validateEnv({ ...base, CORS_ORIGINS: 'http://a.com, https://b.com' })).toBeDefined();
  });
  it('producción con RATE_LIMIT_ENABLED=false -> error', () => {
    expect(() =>
      validateEnv({ ...base, NODE_ENV: 'production', RATE_LIMIT_ENABLED: 'false' }),
    ).toThrow(/RATE_LIMIT_ENABLED/);
  });
  it('fuera de producción permite desactivar el rate limit', () => {
    expect(validateEnv({ ...base, RATE_LIMIT_ENABLED: 'false' }).RATE_LIMIT_ENABLED).toBe(false);
  });

  describe('autenticación (HU-2.2)', () => {
    it.each(['JWT_ACCESS_SECRET', 'JWT_MFA_SECRET', 'TOTP_ENCRYPTION_KEY'])(
      'falta %s -> error',
      (key) => {
        expect(() => validateEnv({ ...base, [key]: undefined })).toThrow(
          /Variables de entorno inválidas/,
        );
      },
    );
    it('secreto JWT corto -> error', () => {
      expect(() => validateEnv({ ...base, JWT_ACCESS_SECRET: 'corto' })).toThrow(
        /JWT_ACCESS_SECRET/,
      );
    });
    it('secretos JWT iguales -> error', () => {
      expect(() => validateEnv({ ...base, JWT_MFA_SECRET: base.JWT_ACCESS_SECRET })).toThrow(
        /distintos/,
      );
    });
    it.each([31, 33])('clave TOTP de %i bytes -> error', (n) => {
      expect(() =>
        validateEnv({ ...base, TOTP_ENCRYPTION_KEY: Buffer.alloc(n, 1).toString('base64') }),
      ).toThrow(/TOTP_ENCRYPTION_KEY/);
    });
    it('clave TOTP que no es base64 -> error', () => {
      expect(() => validateEnv({ ...base, TOTP_ENCRYPTION_KEY: '¡no es base64!' })).toThrow(
        /TOTP_ENCRYPTION_KEY/,
      );
    });
    it('producción con AUTH_COOKIE_SECURE=false -> error', () => {
      expect(() =>
        validateEnv({ ...base, NODE_ENV: 'production', AUTH_COOKIE_SECURE: 'false' }),
      ).toThrow(/AUTH_COOKIE_SECURE/);
    });
    it.each(['JWT_ACCESS_SECRET', 'JWT_MFA_SECRET'])(
      'producción con %s de ejemplo -> error; en development se admite',
      (key) => {
        const example = { ...base, [key]: 'cambia-esto-por-48-bytes-aleatorios-en-base64-x' };
        expect(() => validateEnv({ ...example, NODE_ENV: 'production' })).toThrow(
          new RegExp(`${key} no puede ser el valor de ejemplo`),
        );
        expect(validateEnv(example)).toBeDefined();
      },
    );
    it('producción con clave TOTP de ceros -> error; en development se admite', () => {
      const example = { ...base, TOTP_ENCRYPTION_KEY: Buffer.alloc(32).toString('base64') };
      expect(() => validateEnv({ ...example, NODE_ENV: 'production' })).toThrow(
        /clave de ejemplo/,
      );
      expect(validateEnv(example)).toBeDefined();
    });
    it('SameSite=none sin Secure -> error', () => {
      expect(() =>
        validateEnv({ ...base, AUTH_COOKIE_SAMESITE: 'none', AUTH_COOKIE_SECURE: 'false' }),
      ).toThrow(/SAMESITE/);
    });
    it('SameSite inválido o TRUST_PROXY fuera de rango -> error', () => {
      expect(() => validateEnv({ ...base, AUTH_COOKIE_SAMESITE: 'otro' })).toThrow();
      expect(() => validateEnv({ ...base, TRUST_PROXY: '9' })).toThrow();
    });
  });
});
