import { DomainError } from '../../../common/domain/domain-error.js';

export class InvalidNitError extends DomainError {
  readonly kind = 'VALIDATION';
  readonly code = 'INVALID_NIT';
  constructor() {
    super('El NIT no es válido: revisa el número y el dígito de verificación');
  }
}

export class CompanyNitTakenError extends DomainError {
  readonly kind = 'CONFLICT';
  readonly code = 'COMPANY_NIT_TAKEN';
  constructor() {
    super('Ya existe una empresa registrada con ese NIT');
  }
}

export class AdminEmailTakenError extends DomainError {
  readonly kind = 'CONFLICT';
  readonly code = 'ADMIN_EMAIL_TAKEN';
  constructor() {
    super('El correo ya está registrado');
  }
}

export class LocationNameTakenError extends DomainError {
  readonly kind = 'CONFLICT';
  readonly code = 'LOCATION_NAME_TAKEN';
  constructor() {
    super('Ya existe una sede con ese nombre; usa otro nombre');
  }
}
