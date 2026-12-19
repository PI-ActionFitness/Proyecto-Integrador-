# HU-3.1 — Sedes y centros de costos

## Estado
- Trello: (por verificar; Santiago mueve las tarjetas manualmente) · Lista: Sprint Backlog (último dato registrado)
- **CANCELADA el 2026-12-19 por Santiago Otalora:** no se pudo leer la tarjeta de Trello. El análisis se conserva como borrador (no aprobado); hay que contrastarlo con la tarjeta antes de retomarla.
- Responsable: — (liberada)
- Análisis: entregado 2026-12-19, pendiente de aprobación (D-1..D-11)
- Diseño técnico: pendiente
- Implementación: pendiente
- Revisión: pendiente
- Bloqueada por: nada (HU-2.2 con código aprobado y publicado; solo falta Trello)

## 1. Análisis

Solicitado por: Santiago Otalora · Fecha: 2026-12-19 · Autor: backend-analista · Estado: **pendiente de aprobación**

**Fuente: tarjeta de Trello NO leída** (sin acceso). Criterios desde documentación y código; si la checklist de la tarjeta difiere, prevalece la tarjeta y se reabre el análisis.
- Backlog (`PRODUCT_BACKLOG.md`, HU-03): "Como Administrador de Empresa, quiero crear y gestionar múltiples sedes con su centro de costos para organizar la nómina por sucursal". Prioridad Alta.
- Auditoría `docs/audits/2026-12-17-trello-vs-codigo.md:17`: miembros Santiago y Yesid; implementación previa en `origin/feature/locations-management` (Milton Escamilla), sin fusionar.
- HU-3.2 (UI de sedes, frontend): To Do, escamilladaniel28.

### Objetivo
El ADMIN crea, consulta, edita y activa/desactiva las sedes de su empresa (nombre + código de centro de costos), aisladas por empresa. Habilita HU-05 y HU-06.

### Criterios de aceptación ([C] confirmado · [P] código anterior · [F] falta información)
Rutas propuestas `/api/v1/locations`, envelope `{ success, data, error }`.
1. [C] ADMIN crea sede (`name`, `costCenterCode`) → 201; `companyId` del JWT.
2. [C] ADMIN lista las sedes de su empresa, ordenadas por nombre.
3. [C] ADMIN edita nombre y código.
4. [C] Repositorio con `companyId` obligatorio en cada método.
5. [C] Prueba de dos empresas: A no lista, lee, edita ni desactiva sedes de B.
6. [C] Sede de otra empresa o inexistente → 404 uniforme (D-4).
7. [C] Sin token 401; rol no autorizado 403; ninguna ruta `@Public()`.
8. [C/P] Validación: `name` trim 2–80; `costCenterCode` trim 1–20 `[A-Za-z0-9_-]`; campos desconocidos → 400.
9. [C] `name` único por empresa sin distinguir mayúsculas → 409 `LOCATION_NAME_TAKEN`.
10. [P] `costCenterCode` único por empresa → 409 `LOCATION_COST_CENTER_TAKEN` (D-1).
11. [C] La misma sede puede existir en dos empresas (requiere quitar el `@unique` global, D-1).
12. [P] Activar/desactivar con `isActive`; filtro `?isActive=`.
13. [P] No desactivar la última sede activa → 409 (D-3).
14. [P] Sedes inactivas no asignables a colaboradores/turnos nuevos; histórico se conserva.
15. [F] Eliminar (D-2).
16. [C] Paginación `page`/`pageSize` (20, máx. 100) con `meta { page, pageSize, total }`; proyección mínima (SEC-07, D-9).
17. [P] `activeEmployeesCount` por sede (D-11); conteo de turnos fuera.
18. [C] `AuditLog` en crear/editar/activar/desactivar (antes/después, userId, companyId, IP) (D-10).
19. [C] La sede inicial de HU-01 aparece en el listado.
20. [C] Empresa inactiva sin acceso (cubierto por HU-2.2).
21. [C] Swagger con `@ApiTags('locations')`, HU-3.1, `@ApiBearerAuth()`.
22. [C] Logs sin datos personales ni tokens.

### Reglas de negocio
- R1 unicidad por `(companyId, name)` [C] y `(companyId, costCenterCode)` [P].
- R2 desactivar en lugar de borrar [P]; hoy `Location` no tiene `isActive`.
- R3 siempre al menos una sede activa por empresa [P].
- R4 no borrar sedes con colaboradores o turnos (FK `SetNull` dejaría huérfanos) [P].
- R5 la sede inicial de HU-01 se crea en la transacción del registro; su error de nombre cambia con D-1.
- R6 todo `locationId` recibido se valida como de la misma empresa.
- R7 el código de centro de costos aparece en nómina y exportes (D-5).

### Permisos (propuesta)
| Rol | Listar | Escribir |
|---|---|---|
| ADMIN | todas las de su empresa | sí |
| EMPLOYEE | solo activas, id/nombre/código (D-6) | 403 |
| SUPER_ADMIN | 403 (D-7) | 403 |

### Seguridad y multitenancy
Aislamiento por `companyId` del JWT; SEC-07 paginación; SEC-08 `@Roles` en el handler; transacción para R3 (condición de carrera); 404 uniforme.

### Implementación anterior
- Reutilizable: límites Zod, unicidad sin mayúsculas incluyendo inactivas, bloqueo de última sede y de borrado con asociados, EMPLOYEE ve activas, pruebas descritas en `route.test.ts`.
- No heredar: `companyId = "default"`; 403 en sede ajena; sin paginación; `findFirst`+`create` sin transacción; respuestas inconsistentes; `console.error` del error completo; dependencia de `fortnight-status`; `companyId NOT NULL @default("default")`; el GET que siembra sedes sin sesión.
- En `backend/`: `Location` con `name @unique` global, `costCenterCode` sin unicidad, `companyId` nullable, sin `isActive`; solo el registro crea sedes; no hay módulo `locations`.

### Dependencias
HU-01 y HU-2.2 cumplidas. Habilita HU-05, HU-06/07/08. Frontend HU-3.2 debe adaptarse (envelope, `meta`, códigos `LOCATION_*`, 409). El frontend debe actualizar su Prisma antes de aplicar la migración en la BD compartida. Backfill de Action Fitness (sedes 075/046/062/077) pendiente del NIT.

### Inconsistencias
1. `Location.name` único global vs AGENTS §6.3 (A-6 de HU-01).
2. RF-09 no pide unicidad del código; el código anterior sí.
3. RF-09 dice `tenantId`; backend usa `companyId`.
4. Trabajo previo de Milton Escamilla en otra rama, sin fusionar (102 archivos distintos).
5. 404 vs 403 (`memory.md:26`).
6. 400 vs 409 en "última sede activa".
7. Checklist de la tarjeta no contrastada.

### Decisiones para el responsable (recomendada primero)
- **D-1:** `@@unique([companyId, name])` y `@@unique([companyId, costCenterCode])` en migración aditiva; ajustar el error del registro.
- **D-2:** no exponer DELETE en este corte; solo desactivar.
- **D-3:** última sede activa → 409 `LAST_ACTIVE_LOCATION`.
- **D-4:** 404 uniforme para recursos de otra empresa, como regla para todas las HU.
- **D-5:** editar `costCenterCode` permitido; los reportes ya generados no cambian; revisar en HU-08.
- **D-6:** EMPLOYEE lista solo sedes activas de su empresa (id, nombre, código).
- **D-7:** SUPER_ADMIN 403 en esta API.
- **D-8:** no pasar `companyId` a NOT NULL en esta HU (espera el backfill); el repositorio lo exige siempre.
- **D-9:** paginación `{ data, meta: { page, pageSize, total } }`, 20 por defecto, máx. 100.
- **D-10:** puerto de auditoría genérico en `common/` para datos de empresa.
- **D-11:** `activeEmployeesCount` con un `groupBy`; turnos en HU-06.

### Fuera de alcance
UI (HU-3.2); CRUD de colaboradores y turnos (HU-05/06); conteo de turnos del período; siembra de Action Fitness y backfill; administración global de sedes por SUPER_ADMIN; Coordinador; `companyId` NOT NULL global; aplicar migraciones en la BD compartida; Trello.
## 2. Diseño técnico
## 3. Implementación
