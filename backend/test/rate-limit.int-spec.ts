import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, hasTestDb } from './helpers/create-test-app.js';
import { validPayload } from './helpers/register-payload.js';
import { createTestPrisma, resetDatabase } from './helpers/test-prisma.js';

describe.skipIf(!hasTestDb)('Rate limit del registro (integración)', () => {
  let app: INestApplication;
  beforeAll(async () => {
    process.env.RATE_LIMIT_ENABLED = 'true'; // este archivo prueba el límite
    const prisma = createTestPrisma();
    await resetDatabase(prisma);
    await prisma.$disconnect();
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
  });

  it('5 registros permitidos y el 6.º -> 429; /health no se limita', async () => {
    const server = app.getHttpServer();
    for (let i = 0; i < 5; i++) {
      await request(server).post('/api/v1/companies/register').send(validPayload()).expect(201);
    }
    const res = await request(server)
      .post('/api/v1/companies/register')
      .send(validPayload())
      .expect(429);
    expect(res.body).toEqual({
      success: false,
      data: null,
      error: 'Demasiadas solicitudes. Intenta de nuevo más tarde.',
    });
    for (let i = 0; i < 10; i++) await request(server).get('/api/v1/health').expect(200);
  });
});
