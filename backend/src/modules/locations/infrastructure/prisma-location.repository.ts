import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/infrastructure/prisma/prisma.service.js';
import { Prisma } from '../../../generated/prisma/client.js';
import type { Location } from '../domain/location.js';
import {
  LastActiveLocationError,
  LocationCostCenterTakenError,
  LocationNameTakenError,
} from '../domain/location-errors.js';
import {
  LocationRepository,
  type LocationAudit,
  type LocationListFilter,
} from '../domain/location.repository.js';

function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}

/** Fila de Prisma -> Location del dominio. */
function toLocation(row: {
  id: string;
  companyId: string;
  name: string;
  costCenterCode: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}): Location {
  return {
    id: row.id,
    companyId: row.companyId,
    name: row.name,
    costCenterCode: row.costCenterCode,
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

@Injectable()
export class PrismaLocationRepository extends LocationRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async findById(companyId: string, id: string): Promise<Location | null> {
    const row = await this.prisma.location.findFirst({ where: { id, companyId } });
    return row ? toLocation(row) : null;
  }

  async list(
    companyId: string,
    filter: LocationListFilter,
  ): Promise<{ items: Location[]; total: number }> {
    const where: Prisma.LocationWhereInput = {
      companyId,
      ...(filter.isActive !== undefined && { isActive: filter.isActive }),
    };
    // Las dos lecturas en una transacción: la lista y el total ven los mismos datos.
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.location.findMany({
        where,
        orderBy: { name: 'asc' },
        skip: (filter.page - 1) * filter.pageSize,
        take: filter.pageSize,
      }),
      this.prisma.location.count({ where }),
    ]);
    return { items: rows.map(toLocation), total };
  }

  async nameExists(companyId: string, name: string, exceptId?: string): Promise<boolean> {
    // mode 'insensitive': "Norte" y "norte" se consideran el mismo nombre.
    const row = await this.prisma.location.findFirst({
      where: {
        companyId,
        name: { equals: name, mode: 'insensitive' },
        ...(exceptId && { id: { not: exceptId } }),
      },
      select: { id: true },
    });
    return row !== null;
  }

  async costCenterCodeExists(companyId: string, code: string, exceptId?: string): Promise<boolean> {
    const row = await this.prisma.location.findFirst({
      where: {
        companyId,
        costCenterCode: { equals: code, mode: 'insensitive' },
        ...(exceptId && { id: { not: exceptId } }),
      },
      select: { id: true },
    });
    return row !== null;
  }

  async create(
    companyId: string,
    data: { name: string; costCenterCode: string },
    audit: LocationAudit,
  ): Promise<Location> {
    try {
      // La sede y su AuditLog se guardan juntos o ninguno.
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.location.create({ data: { ...data, companyId } });
        await tx.auditLog.create({
          data: {
            action: 'CREATE_LOCATION',
            resource: `Location:${row.id}`,
            userId: audit.actorUserId,
            companyId,
            ipAddress: audit.ipAddress,
            newValues: {
              name: row.name,
              costCenterCode: row.costCenterCode,
              isActive: row.isActive,
            },
          },
        });
        return toLocation(row);
      });
    } catch (e) {
      throw await this.translateUniqueViolation(e, companyId, data.name);
    }
  }

  async update(
    companyId: string,
    id: string,
    changes: { name?: string; costCenterCode?: string },
    audit: LocationAudit,
  ): Promise<Location | null> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const current = await tx.location.findFirst({ where: { id, companyId } });
        if (!current) return null;

        const row = await tx.location.update({ where: { id, companyId }, data: changes });

        // El AuditLog guarda solo los campos que de verdad cambian.
        const oldValues: Record<string, string> = {};
        const newValues: Record<string, string> = {};
        if (changes.name !== undefined && changes.name !== current.name) {
          oldValues.name = current.name;
          newValues.name = row.name;
        }
        if (
          changes.costCenterCode !== undefined &&
          changes.costCenterCode !== current.costCenterCode
        ) {
          oldValues.costCenterCode = current.costCenterCode;
          newValues.costCenterCode = row.costCenterCode;
        }
        await tx.auditLog.create({
          data: {
            action: 'UPDATE_LOCATION',
            resource: `Location:${id}`,
            userId: audit.actorUserId,
            companyId,
            ipAddress: audit.ipAddress,
            oldValues,
            newValues,
          },
        });
        return toLocation(row);
      });
    } catch (e) {
      throw await this.translateUniqueViolation(e, companyId, changes.name, id);
    }
  }

  async changeStatus(
    companyId: string,
    id: string,
    isActive: boolean,
    audit: LocationAudit,
  ): Promise<Location | null> {
    return this.prisma.$transaction(async (tx) => {
      if (!isActive) {
        // Bloqueo de fila: actualizar la empresa hace que PostgreSQL la retenga hasta que esta
        // transacción termine. Si dos ADMIN desactivan sedes a la vez, el segundo espera y luego
        // cuenta con los datos ya guardados; sin esto ambos contarían "2 activas" y quedaría 0.
        await tx.company.update({ where: { id: companyId }, data: { updatedAt: new Date() } });
      }

      const current = await tx.location.findFirst({ where: { id, companyId } });
      if (!current) return null;

      if (!isActive) {
        const activeCount = await tx.location.count({ where: { companyId, isActive: true } });
        // Lanzar dentro de la transacción la deshace: no se guarda nada.
        if (activeCount <= 1) throw new LastActiveLocationError();
      }

      const row = await tx.location.update({ where: { id, companyId }, data: { isActive } });
      await tx.auditLog.create({
        data: {
          action: isActive ? 'ACTIVATE_LOCATION' : 'DEACTIVATE_LOCATION',
          resource: `Location:${id}`,
          userId: audit.actorUserId,
          companyId,
          ipAddress: audit.ipAddress,
          oldValues: { isActive: current.isActive },
          newValues: { isActive: row.isActive },
        },
      });
      return toLocation(row);
    });
  }

  /**
   * P2002 = la BD rechazó un valor repetido. Solo pasa si dos peticiones guardan lo mismo a la vez
   * (el caso de uso ya comprobó antes). Se averigua qué campo chocó para dar el 409 correcto.
   */
  private async translateUniqueViolation(
    e: unknown,
    companyId: string,
    name: string | undefined,
    id?: string,
  ): Promise<unknown> {
    if (!isUniqueViolation(e)) return e;
    if (name !== undefined && (await this.nameExists(companyId, name, id))) {
      return new LocationNameTakenError();
    }
    return new LocationCostCenterTakenError();
  }
}
