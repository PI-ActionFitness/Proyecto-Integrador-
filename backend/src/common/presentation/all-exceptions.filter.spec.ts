import {
  type ArgumentsHost,
  BadRequestException,
  Logger,
  ConflictException,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { describe, expect, it, vi } from 'vitest';
import { DomainError } from '../domain/domain-error.js';
import { AllExceptionsFilter } from './all-exceptions.filter.js';

class ValErr extends DomainError {
  readonly kind = 'VALIDATION';
  readonly code = 'V';
}
class ConfErr extends DomainError {
  readonly kind = 'CONFLICT';
  readonly code = 'C';
}

class TooMany extends DomainError {
  readonly kind = 'TOO_MANY_REQUESTS';
  readonly code = 'T';
  constructor(override readonly retryAfterSeconds: number) {
    super('Demasiados');
  }
}
class OtherKind extends DomainError {
  constructor(
    readonly kind: 'UNAUTHENTICATED' | 'FORBIDDEN' | 'NOT_FOUND',
    message: string,
  ) {
    super(message);
  }
  readonly code = 'O';
}

function runFull(exception: unknown) {
  const setHeader = vi.fn();
  const json = vi.fn();
  const status = vi.fn<(code: number) => { json: typeof json }>(() => ({ json }));
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status, setHeader }),
      getRequest: () => ({ method: 'POST', url: '/x' }),
    }),
  } as unknown as ArgumentsHost;
  new AllExceptionsFilter().catch(exception, host);
  return {
    status: status.mock.calls[0]![0] as number,
    body: json.mock.calls[0]![0] as unknown,
    setHeader,
  };
}

function run(exception: unknown) {
  const { status, body } = runFull(exception);
  return { status, body };
}

const err = (s: number, m: string) => ({
  status: s,
  body: { success: false, data: null, error: m },
});

describe('AllExceptionsFilter', () => {
  it('VALIDATION -> 400', () => expect(run(new ValErr('malo'))).toEqual(err(400, 'malo')));
  it('kinds de autenticación -> 401/403/404', () => {
    expect(run(new OtherKind('UNAUTHENTICATED', 'u'))).toEqual(err(401, 'u'));
    expect(run(new OtherKind('FORBIDDEN', 'f'))).toEqual(err(403, 'f'));
    expect(run(new OtherKind('NOT_FOUND', 'n'))).toEqual(err(404, 'n'));
  });
  it('TOO_MANY_REQUESTS -> 429 con Retry-After', () => {
    const r = runFull(new TooMany(900));
    expect(r.status).toBe(429);
    expect(r.setHeader).toHaveBeenCalledWith('Retry-After', '900');
  });
  it('sin retryAfterSeconds no envía Retry-After', () => {
    expect(runFull(new ConfErr('dup')).setHeader).not.toHaveBeenCalled();
  });
  it('CONFLICT -> 409', () => expect(run(new ConfErr('dup'))).toEqual(err(409, 'dup')));
  it('HttpException conserva estado y mensaje', () => {
    expect(run(new ConflictException('x'))).toEqual(err(409, 'x'));
    expect(run(new BadRequestException('Datos inválidos: a'))).toEqual(
      err(400, 'Datos inválidos: a'),
    );
  });
  it('Throttler -> 429 en español', () =>
    expect(run(new ThrottlerException())).toEqual(
      err(429, 'Demasiadas solicitudes. Intenta de nuevo más tarde.'),
    ));
  it('404 y 413', () => {
    expect(run(new NotFoundException())).toEqual(err(404, 'Recurso no encontrado'));
    expect(run(new PayloadTooLargeException())).toEqual(
      err(413, 'La solicitud es demasiado grande'),
    );
  });
  it('JSON malformado -> 400', () =>
    expect(run({ type: 'entity.parse.failed' })).toEqual(
      err(400, 'El cuerpo de la solicitud no es un JSON válido'),
    ));
  it('JSON malformado envuelto por Nest (causa SyntaxError) -> 400', () =>
    expect(
      run(new BadRequestException('Unexpected token', { cause: new SyntaxError('x') })),
    ).toEqual(err(400, 'El cuerpo de la solicitud no es un JSON válido')));
  it('el log del 500 no incluye el mensaje del error (puede traer datos de la fila)', () => {
    const spy = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    run(Object.assign(new Error('Unique constraint failed: dueno@secreto.co'), { code: 'P2002' }));
    const logged = JSON.stringify(spy.mock.calls);
    expect(logged).toContain('P2002');
    expect(logged).not.toContain('dueno@secreto.co');
    spy.mockRestore();
  });
  it('error desconocido -> 500 sin mensaje crudo', () => {
    const r = run(new Error('secreto interno'));
    expect(r).toEqual(err(500, 'Error interno del servidor'));
    expect(JSON.stringify(r)).not.toContain('secreto');
  });
});
