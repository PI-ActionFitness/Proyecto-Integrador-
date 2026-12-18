export type DomainErrorKind = 'VALIDATION' | 'CONFLICT';

/** Error de negocio. El dominio no conoce HTTP: `kind` es semántico y el filtro lo traduce. */
export abstract class DomainError extends Error {
  abstract readonly kind: DomainErrorKind;
  /** Código estable, p. ej. 'COMPANY_NIT_TAKEN'. */
  abstract readonly code: string;
}
