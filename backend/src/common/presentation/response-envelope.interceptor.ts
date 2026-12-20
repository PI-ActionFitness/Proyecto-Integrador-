import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { Paginated } from './paginated.js';

@Injectable()
export class ResponseEnvelopeInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      map((data: unknown) =>
        // Las listas paginadas llevan `meta` al lado de `data` (contrato AGENTS §5).
        data instanceof Paginated
          ? { success: true, data: data.items, error: null, meta: data.meta }
          : { success: true, data, error: null },
      ),
    );
  }
}
