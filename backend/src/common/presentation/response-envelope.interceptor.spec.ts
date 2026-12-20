import { lastValueFrom, of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { Paginated } from './paginated.js';
import { ResponseEnvelopeInterceptor } from './response-envelope.interceptor.js';

describe('ResponseEnvelopeInterceptor', () => {
  it('envuelve en { success, data, error }', async () => {
    const out = await lastValueFrom(
      new ResponseEnvelopeInterceptor().intercept(
        {} as ExecutionContext,
        {
          handle: () => of({ a: 1 }),
        } as CallHandler,
      ),
    );
    expect(out).toEqual({ success: true, data: { a: 1 }, error: null });
  });

  it('una lista Paginated pone los items en data y meta al lado', async () => {
    const meta = { page: 1, pageSize: 20, total: 1 };
    const out = await lastValueFrom(
      new ResponseEnvelopeInterceptor().intercept(
        {} as ExecutionContext,
        { handle: () => of(new Paginated([{ a: 1 }], meta)) } as CallHandler,
      ),
    );
    expect(out).toEqual({ success: true, data: [{ a: 1 }], error: null, meta });
  });
});
