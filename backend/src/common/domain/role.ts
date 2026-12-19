/** Roles del sistema; coincide 1:1 con el enum Prisma `UserRole`. Coordinador llega con HU-04 (añadir aquí y en el enum). */
export const ROLES = ['SUPER_ADMIN', 'ADMIN', 'EMPLOYEE'] as const;
export type Role = (typeof ROLES)[number];
