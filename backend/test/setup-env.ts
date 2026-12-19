import 'dotenv/config';

process.env.NODE_ENV = 'test';
process.env.CORS_ORIGINS = 'http://localhost:3000';
process.env.RATE_LIMIT_ENABLED = 'false';
process.env.SWAGGER_ENABLED = 'true';
// Secretos ficticios de prueba (HU-2.2); no son los del .env local.
process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789-abcdefghijklmnop';
process.env.JWT_MFA_SECRET = 'test-mfa-secret-0123456789-abcdefghijklmnopqrs';
process.env.TOTP_ENCRYPTION_KEY = Buffer.alloc(32, 9).toString('base64');
process.env.TOTP_ENCRYPTION_KEY_VERSION = '1';
process.env.AUTH_COOKIE_SECURE = 'false';
process.env.AUTH_COOKIE_SAMESITE = 'lax';
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
else process.env.DATABASE_URL ??= 'postgresql://sin-bd:sin-bd@localhost:5432/sin_bd_test';
