import type { Role } from '../domain/role.js';

/** Identidad de quien opera, construida desde el JWT verificado. Invariante: companyId === null <=> SUPER_ADMIN. */
export interface Actor {
  userId: string;
  role: Role;
  companyId: string | null;
  employeeId: string | null;
}
