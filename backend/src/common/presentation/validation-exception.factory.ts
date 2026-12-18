import { BadRequestException, ValidationError } from '@nestjs/common';

function collect(errors: ValidationError[], out: string[]): void {
  for (const e of errors) {
    if (e.constraints) out.push(...Object.values(e.constraints));
    if (e.children?.length) collect(e.children, out);
  }
}

/** Aplana errores anidados en un solo `error` string (contrato DOCS.md §4). */
export function validationExceptionFactory(errors: ValidationError[]): BadRequestException {
  const messages: string[] = [];
  collect(errors, messages);
  return new BadRequestException(`Datos inválidos: ${messages.join('; ')}`);
}
