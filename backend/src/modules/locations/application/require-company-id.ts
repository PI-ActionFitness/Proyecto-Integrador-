import type { Actor } from '../../../common/application/actor.js';
import { CompanyRequiredError } from '../domain/location-errors.js';

/** @Roles ya bloquea al SUPER_ADMIN; esto es una segunda barrera y le dice a TypeScript que companyId no es null. */
export function requireCompanyId(actor: Actor): string {
  if (actor.companyId === null) throw new CompanyRequiredError();
  return actor.companyId;
}
