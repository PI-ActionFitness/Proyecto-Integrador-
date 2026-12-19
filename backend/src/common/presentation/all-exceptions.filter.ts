import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { DomainError } from '../domain/domain-error.js';

const DOMAIN_STATUS = {
  VALIDATION: HttpStatus.BAD_REQUEST,
  CONFLICT: HttpStatus.CONFLICT,
  UNAUTHENTICATED: HttpStatus.UNAUTHORIZED,
  FORBIDDEN: HttpStatus.FORBIDDEN,
  NOT_FOUND: HttpStatus.NOT_FOUND,
  TOO_MANY_REQUESTS: HttpStatus.TOO_MANY_REQUESTS,
} as const;

/** Toda respuesta de error sale como { success:false, data:null, error:<string en español> }. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const res = http.getResponse<Response>();
    const req = http.getRequest<Request>();
    const { status, message } = this.translate(exception, req);
    if (exception instanceof DomainError && exception.retryAfterSeconds !== undefined) {
      res.setHeader('Retry-After', String(exception.retryAfterSeconds));
    }
    res.status(status).json({ success: false, data: null, error: message });
  }

  private translate(exception: unknown, req: Request): { status: number; message: string } {
    if (exception instanceof DomainError) {
      return { status: DOMAIN_STATUS[exception.kind], message: exception.message };
    }
    if (exception instanceof ThrottlerException) {
      return {
        status: HttpStatus.TOO_MANY_REQUESTS,
        message: 'Demasiadas solicitudes. Intenta de nuevo más tarde.',
      };
    }
    if (exception instanceof PayloadTooLargeException) {
      return { status: 413, message: 'La solicitud es demasiado grande' };
    }
    if (exception instanceof NotFoundException) {
      return { status: 404, message: 'Recurso no encontrado' };
    }
    if (exception instanceof HttpException) {
      // Nest envuelve los errores del body-parser; la causa conserva el origen.
      if (exception.cause instanceof SyntaxError) {
        return { status: 400, message: 'El cuerpo de la solicitud no es un JSON válido' };
      }
      if (exception.getStatus() === 413) {
        return { status: 413, message: 'La solicitud es demasiado grande' };
      }
      const body = exception.getResponse();
      const message = typeof body === 'string' ? body : exception.message;
      return { status: exception.getStatus(), message };
    }
    if (this.isBodyParserError(exception)) {
      const status = exception.type === 'entity.too.large' ? 413 : 400;
      return {
        status,
        message:
          status === 413
            ? 'La solicitud es demasiado grande'
            : 'El cuerpo de la solicitud no es un JSON válido',
      };
    }
    this.logUnexpected(exception, req);
    return { status: 500, message: 'Error interno del servidor' };
  }

  /**
   * Solo tipo, código y líneas "at": el mensaje de un error de Prisma puede incluir valores de la
   * fila (correo, hashes) y la petición contiene contraseña y PIN.
   */
  private logUnexpected(exception: unknown, req: Request): void {
    const name = exception instanceof Error ? exception.name : typeof exception;
    const code =
      typeof exception === 'object' && exception !== null && 'code' in exception
        ? String((exception as { code: unknown }).code)
        : '-';
    const frames =
      exception instanceof Error
        ? (exception.stack ?? '')
            .split('\n')
            .filter((l) => l.trim().startsWith('at '))
            .join('\n')
        : undefined;
    this.logger.error(`${req.method} ${req.path} -> ${name} (código: ${code})`, frames);
  }

  private isBodyParserError(e: unknown): e is { type: string } {
    return (
      typeof e === 'object' &&
      e !== null &&
      'type' in e &&
      typeof (e as { type: unknown }).type === 'string' &&
      ['entity.parse.failed', 'entity.too.large'].includes((e as { type: string }).type)
    );
  }
}
