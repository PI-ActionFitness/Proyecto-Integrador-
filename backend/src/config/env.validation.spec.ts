import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.validation.js';

const base = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/x',
  CORS_ORIGINS: 'http://localhost:3000',
};

describe('validateEnv', () => {
  it('aplica valores por defecto', () => {
    const env = validateEnv(base);
    expect(env).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3001,
      RATE_LIMIT_ENABLED: true,
      SWAGGER_ENABLED: true,
    });
  });
  it('Swagger desactivado por defecto en producción', () => {
    expect(validateEnv({ ...base, NODE_ENV: 'production' }).SWAGGER_ENABLED).toBe(false);
  });
  it('falta DATABASE_URL -> error', () => {
    expect(() => validateEnv({ CORS_ORIGINS: base.CORS_ORIGINS })).toThrow(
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
});
