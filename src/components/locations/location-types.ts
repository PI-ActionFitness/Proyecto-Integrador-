// Sede tal como la devuelve GET /api/locations a un ADMIN (con conteos).
export interface ManagedLocation {
  id: string;
  companyId?: string;
  name: string;
  costCenterCode: string;
  isActive: boolean;
  activeEmployeesCount?: number;
  currentPeriodWorkLogsCount?: number;
}

export interface LocationMutationResponse {
  success?: boolean;
  error?: string;
  data?: ManagedLocation;
  existing?: ManagedLocation;
}

export const DELETE_CONFLICT_MESSAGE =
  "No se puede eliminar una sede con empleados o turnos. Desactívala en su lugar.";
