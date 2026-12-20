/** Sede tal como la ve el resto del código (nunca el tipo de Prisma). */
export interface Location {
  id: string;
  companyId: string;
  name: string;
  costCenterCode: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
