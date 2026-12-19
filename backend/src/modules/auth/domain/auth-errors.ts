import { DomainError } from '../../../common/domain/domain-error.js';

export class InvalidCredentialsError extends DomainError {
  readonly kind = 'UNAUTHENTICATED';
  readonly code = 'INVALID_CREDENTIALS';
  constructor() {
    super('Credenciales inválidas');
  }
}

export class InvalidMfaStepError extends DomainError {
  readonly kind = 'UNAUTHENTICATED';
  readonly code = 'INVALID_MFA_STEP';
  constructor() {
    super('Código inválido o verificación expirada. Inicia sesión de nuevo.');
  }
}

export class InvalidSessionError extends DomainError {
  readonly kind = 'UNAUTHENTICATED';
  readonly code = 'INVALID_SESSION';
  constructor() {
    super('Sesión inválida o expirada');
  }
}

export class TooManyAttemptsError extends DomainError {
  readonly kind = 'TOO_MANY_REQUESTS';
  readonly code = 'TOO_MANY_ATTEMPTS';
  constructor(override readonly retryAfterSeconds: number) {
    const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
    super(
      `Demasiados intentos fallidos. Intenta de nuevo en ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}.`,
    );
  }
}

export class InvalidStepUpError extends DomainError {
  readonly kind = 'VALIDATION';
  readonly code = 'INVALID_STEP_UP';
  constructor() {
    super('Contraseña o código de verificación inválidos');
  }
}

export class TwoFactorAlreadyEnabledError extends DomainError {
  readonly kind = 'CONFLICT';
  readonly code = 'TWO_FACTOR_ALREADY_ENABLED';
  constructor() {
    super('La verificación en dos pasos ya está activa');
  }
}

export class TwoFactorSetupMissingError extends DomainError {
  readonly kind = 'VALIDATION';
  readonly code = 'TWO_FACTOR_SETUP_MISSING';
  constructor() {
    super('Primero genera el código QR');
  }
}

export class AdminUserNotFoundError extends DomainError {
  readonly kind = 'NOT_FOUND';
  readonly code = 'ADMIN_USER_NOT_FOUND';
  constructor() {
    super('Usuario no encontrado');
  }
}
