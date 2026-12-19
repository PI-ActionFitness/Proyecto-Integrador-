export type DomainErrorKind =
  'VALIDATION' | 'CONFLICT' | 'UNAUTHENTICATED' | 'FORBIDDEN' | 'NOT_FOUND' | 'TOO_MANY_REQUESTS';

/** Error de negocio. El dominio no conoce HTTP: `kind` es semántico y el filtro lo traduce. */
export abstract class DomainError extends Error {
  abstract readonly kind: DomainErrorKind;
  /** Código estable, p. ej. 'COMPANY_NIT_TAKEN'. */
  abstract readonly code: string;
  /** Solo TOO_MANY_REQUESTS: segundos para la cabecera Retry-After. */
  readonly retryAfterSeconds?: number;
}
