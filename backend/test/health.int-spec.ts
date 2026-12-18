import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, hasTestDb } from './helpers/create-test-app.js';

describe.skipIf(!hasTestDb)('Health y configuración HTTP (integración)', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/health -> 200 con envelope', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body).toEqual({
      success: true,
      data: { status: 'ok', database: 'up' },
      error: null,
    });
  });

  it('incluye cabeceras de Helmet', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('CORS: origen permitido recibe la cabecera y otro no', async () => {
    const ok = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:3000');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    const bad = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('Origin', 'http://malo.example');
    expect(bad.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('/api/docs responde 200', async () => {
    await request(app.getHttpServer()).get('/api/docs').expect(200);
  });

  it('ruta inexistente -> 404 con envelope de error', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/nada').expect(404);
    expect(res.body).toEqual({ success: false, data: null, error: 'Recurso no encontrado' });
  });
});
