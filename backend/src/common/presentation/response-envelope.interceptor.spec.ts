import { lastValueFrom, of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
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
});
