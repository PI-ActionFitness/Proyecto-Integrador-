import type { Location } from './location.js';

/** Quién hizo el cambio y desde dónde; se guarda en el AuditLog. */
export interface LocationAudit {
  actorUserId: string;
  ipAddress: string | null;
}

export interface LocationListFilter {
  isActive?: boolean;
  page: number;
  pageSize: number;
}

/** Puerto. Todos los métodos exigen companyId: así ninguna consulta puede salirse de la empresa (AGENTS §6.3). */
export abstract class LocationRepository {
  /** Sede con ese id SOLO si es de la empresa; si no, null (otra empresa = inexistente). */
  abstract findById(companyId: string, id: string): Promise<Location | null>;
  /** Página ordenada por nombre y total de filas con el mismo filtro. */
  abstract list(
    companyId: string,
    filter: LocationListFilter,
  ): Promise<{ items: Location[]; total: number }>;
  /** ¿Hay otra sede de la empresa con ese nombre, sin distinguir mayúsculas? Incluye inactivas. */
  abstract nameExists(companyId: string, name: string, exceptId?: string): Promise<boolean>;
  /** Igual para costCenterCode. */
  abstract costCenterCodeExists(
    companyId: string,
    code: string,
    exceptId?: string,
  ): Promise<boolean>;
  /** Crea la sede (activa) + AuditLog CREATE_LOCATION en una transacción. */
  abstract create(
    companyId: string,
    data: { name: string; costCenterCode: string },
    audit: LocationAudit,
  ): Promise<Location>;
  /** Cambia name y/o costCenterCode + AuditLog UPDATE_LOCATION en una transacción. null si no es de la empresa. */
  abstract update(
    companyId: string,
    id: string,
    changes: { name?: string; costCenterCode?: string },
    audit: LocationAudit,
  ): Promise<Location | null>;
  /** Activa o desactiva + AuditLog en una transacción. Al desactivar lanza LastActiveLocationError si es la última activa. */
  abstract changeStatus(
    companyId: string,
    id: string,
    isActive: boolean,
    audit: LocationAudit,
  ): Promise<Location | null>;
}
