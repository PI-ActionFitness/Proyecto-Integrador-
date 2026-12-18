import type { ValidationError } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { validationExceptionFactory } from './validation-exception.factory.js';

describe('validationExceptionFactory', () => {
  it('aplana errores anidados y une los mensajes', () => {
    const errors: ValidationError[] = [
      {
        property: 'company',
        children: [
          { property: 'nit', constraints: { matches: 'El NIT debe tener el formato 900123456-8' } },
        ],
      },
      { property: 'x', constraints: { a: 'Otro error' } },
    ];
    const ex = validationExceptionFactory(errors);
    expect(ex.getStatus()).toBe(400);
    expect(ex.message).toBe(
      'Datos inválidos: El NIT debe tener el formato 900123456-8; Otro error',
    );
  });
});
