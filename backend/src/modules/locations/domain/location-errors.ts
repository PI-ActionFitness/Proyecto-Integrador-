import { DomainError } from '../../../common/domain/domain-error.js';

export class LocationNotFoundError extends DomainError {
  readonly kind = 'NOT_FOUND';
  readonly code = 'LOCATION_NOT_FOUND';
  constructor() {
    super('Sede no encontrada');
  }
}

export class LocationNameTakenError extends DomainError {
  readonly kind = 'CONFLICT';
  readonly code = 'LOCATION_NAME_TAKEN';
  constructor() {
    super('Ya existe una sede con ese nombre en tu empresa');
  }
}

export class LocationCostCenterTakenError extends DomainError {
  readonly kind = 'CONFLICT';
  readonly code = 'LOCATION_COST_CENTER_TAKEN';
  constructor() {
    super('Ya existe una sede con ese código de centro de costos en tu empresa');
  }
}

export class LastActiveLocationError extends DomainError {
  readonly kind = 'CONFLICT';
  readonly code = 'LAST_ACTIVE_LOCATION';
  constructor() {
    super('No puedes desactivar la última sede activa de tu empresa');
  }
}

export class EmptyLocationUpdateError extends DomainError {
  readonly kind = 'VALIDATION';
  readonly code = 'LOCATION_UPDATE_EMPTY';
  constructor() {
    super('Envía al menos un campo para actualizar: name o costCenterCode');
  }
}

export class CompanyRequiredError extends DomainError {
  readonly kind = 'FORBIDDEN';
  readonly code = 'COMPANY_REQUIRED';
  constructor() {
    super('No tienes permisos para realizar esta acción');
  }
}
