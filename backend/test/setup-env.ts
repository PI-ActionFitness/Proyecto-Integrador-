import 'dotenv/config';

process.env.NODE_ENV = 'test';
process.env.CORS_ORIGINS = 'http://localhost:3000';
process.env.RATE_LIMIT_ENABLED = 'false';
process.env.SWAGGER_ENABLED = 'true';
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
else process.env.DATABASE_URL ??= 'postgresql://sin-bd:sin-bd@localhost:5432/sin_bd_test';
