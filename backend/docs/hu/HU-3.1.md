# HU-3.1 — Sedes y centros de costos

## Estado
- Trello: https://trello.com/c/u8SaP3RZ · Lista: In Progress (movida por Santiago el 2026-12-19; tarjeta leída el 2026-12-20)
- Cancelada el 2026-12-19 (no se podía leer la tarjeta). **Retomada el 2026-12-20 por Santiago Otalora** tras leer la tarjeta.
- Responsable: Santiago Otalora
- Análisis: **aprobado 2026-12-20** por Santiago Otalora (decisiones 1–8 con la opción recomendada: a)
- Diseño técnico: **aprobado 2026-12-20** por Santiago Otalora (C-2..C-9 con la opción a; C-1 resuelta por ADR-004)
- Implementación: terminada 2026-12-20 · test:int ✅ 115/115 (13 archivos, ejecutado por el orquestador el 2026-12-20 con el consentimiento escrito de Santiago)
- Revisión: 2 — APROBADO (2026-12-20)
- Bloqueada por: nada. Decisión 4 resuelta con la opción a) el 2026-12-20: BD local verificada (versión backend); migración aditiva y tolerante; conflicto con la migración del frontend en la base compartida = pendiente de equipo

## 1. Análisis

Solicitado por: Santiago Otalora · Fecha: 2026-12-20 · Autor: backend-analista · Estado: **pendiente de aprobación**. Reemplaza al borrador del 2026-12-19, que se hizo sin leer la tarjeta.

### Fuentes usadas
- **Tarjeta de Trello leída el 2026-12-20**: https://trello.com/c/u8SaP3RZ. Lista In Progress (movida por Santiago el 2026-12-19). Miembros: Santiago y Yesid. Etiquetas: Alta, Backend. La checklist está escrita dentro de la descripción. Tiene un comentario de Maryuris (2026-12-18).
- `backend/AGENTS.md` (§3.4, §5, §6.3), `backend/memory.md`, `backend/docs/hu/HU-01.md`, `backend/docs/development/team-progress.md`.
- `backend/prisma/schema.prisma` y `backend/prisma/migrations/`.
- Implementación anterior (con `git show`): `origin/feature/locations-management` (`src/app/api/locations/route.ts`, `[id]/route.ts`, `src/lib/validations.ts`); `origin/frontend` (`prisma/migrations/1_locations_and_ai_cache/migration.sql`, `schema.prisma`); `origin/integration/frontend-to-develop` (`schema.prisma`).

### Objetivo
Como Administrador de Empresa, crear, consultar y editar las sedes de mi empresa y sus centros de costos, mediante servicios seguros. Cada sede pertenece solo a su empresa y nadie ve ni toca las de otra. (Tarjeta)

### Criterios de aceptación ([T] tarjeta · [P] implementación anterior, por validar · [F] falta información)
1. [T] Un ADMIN crea sedes asociadas a su empresa. El `companyId` sale del JWT, nunca del cuerpo. Devuelve 201.
2. [T] Un ADMIN consulta las sedes de su empresa: lista y detalle.
3. [T] Un ADMIN edita una sede (`name`, `costCenterCode`).
4. [F] Los centros de costos quedan asociados a la sede "según el modelo definido". La tarjeta no define el modelo (Decisión 1).
5. [T] Cada sede pertenece a una sola empresa (`companyId` + FK en el schema).
6. [T] Un usuario no consulta ni modifica sedes de otra empresa. Test de integración con dos empresas para listar, leer y editar.
7. [T] Validación: `name` de 2 a 80 caracteres, sin espacios sobrantes; `costCenterCode` de 1 a 20 caracteres `[A-Za-z0-9_-]`. Campos desconocidos → 400. Límites tomados de [P] (`validations.ts`).
8. [T] Errores y respuestas con el envelope `{ success, data, error }` (AGENTS §5): 400, 401, 403, 404, 409.
9. [T] Pruebas de crear, consultar y editar, más la de aislamiento.
10. [T] Endpoints documentados en Swagger (`@ApiTags('locations')`, `@ApiBearerAuth()`).
11. [P] Unicidad por empresa, sin distinguir mayúsculas e incluyendo las sedes inactivas: `name` → 409 `LOCATION_NAME_TAKEN`; `costCenterCode` → 409 `LOCATION_COST_CENTER_TAKEN`.
12. [P] Activar o desactivar con `isActive`. Una sede inactiva sigue en la BD y en el histórico.
13. [P] No se puede desactivar la última sede activa de la empresa. La app Next responde 400; se propone 409 `LAST_ACTIVE_LOCATION`.
14. [P] El ADMIN lista todas sus sedes, con filtro opcional `?isActive=`.
15. [P] Orden por nombre. `activeEmployeesCount` es opcional (Decisión 6).
16. [P] Mensajes de error en español, sin datos de otra empresa.
17. [F] Eliminar sedes: la tarjeta no lo menciona (Decisión 2).
18. [F] Paginación: la tarjeta no la menciona; AGENTS §6.4 la pide (SEC-07) (Decisión 5).

### Reglas de negocio
- **Sede inicial del registro (HU-01):** se crea en la transacción del registro, con el `companyId` de la empresa nueva, y debe aparecer en el listado. Hoy el nombre es único a nivel global, así que el registro puede responder 409 `LOCATION_NAME_TAKEN` (HU-01 A-6). Con la unicidad por empresa, ese 409 ya no puede ocurrir en el registro. Hay que revisar el test de HU-01 que lo cubre.
- **Unicidad por empresa:** `(companyId, name)` y `(companyId, costCenterCode)`. Dos empresas pueden tener una sede con el mismo nombre.
- **Activar/desactivar:**
  - Es la forma de "quitar" una sede sin perder el histórico.
  - Siempre debe quedar al menos una sede activa por empresa. La comprobación y el cambio van en una transacción, para que dos ADMIN no puedan desactivar a la vez la última sede.
  - Las sedes inactivas no se asignan a empleados ni turnos nuevos. Eso se aplica en HU-05 y HU-06; aquí solo se crea el campo.
- Editar `costCenterCode` está permitido [P]. Su efecto en los reportes ya generados se revisa en HU-08.
- Todo `locationId` que llegue desde otra HU se valida como de la misma empresa (AGENTS §6.3).

### Permisos por rol (propuesta)
| Rol | Listar / ver | Crear / editar / activar |
|---|---|---|
| ADMIN | todas las de su empresa (activas e inactivas) | sí |
| EMPLOYEE | solo las activas de su empresa, con `id`, `name` y `costCenterCode` ([P]; las necesitan los formularios de turno) | 403 |
| SUPER_ADMIN | 403 (no pertenece a ninguna empresa) | 403 |

Sin token, 401. Ninguna ruta es `@Public()`. `@Roles()` va en cada handler.

### Seguridad y multitenancy
- El `companyId` sale siempre del `Actor` (JWT). Nunca viene en el cuerpo ni en la URL.
- Cada método del repositorio recibe `companyId` obligatorio y lo aplica en el `where` y en el `create` (AGENTS §6.3). Las búsquedas y los updates filtran por `id` y `companyId` juntos.
- Sede de otra empresa o inexistente: se recomienda responder el mismo 404 (Decisión 3).
- Se responde con un DTO propio (`id`, `name`, `costCenterCode`, `isActive`, `createdAt`, `updatedAt`), nunca con el modelo Prisma.
- Sin `console.error` del error completo. Auditoría según la Decisión 7.

### Qué existe en el backend NestJS y qué cambia
- **Se reutiliza:**
  - `Actor`, `@CurrentActor`, `@Roles`, `@Public` y el guard JWT global.
  - El filtro de errores, el envelope y `DomainError`.
  - `PrismaService`, `Company` y `Location.companyId` (nullable, con FK).
  - La sede inicial que ya crea el registro de HU-01.
  - El módulo `locations` todavía no existe.
- **Cambios en `schema.prisma`:**
  - Añadir `Location.isActive Boolean @default(true)`.
  - Añadir `@@unique([companyId, name])` y `@@unique([companyId, costCenterCode])`.
  - Posible modelo `CostCenter` (Decisión 1).
  - La migración tiene que ser aditiva.
- **Hallazgo:** la base compartida puede tener ya otra versión de `Location`.
  - Según Maryuris, la migración del frontend `1_locations_and_ai_cache` está aplicada en la base real.
  - En `origin/frontend` esa migración hace tres cosas: quita `Location_name_key`, añade `companyId TEXT NOT NULL DEFAULT 'default'` (sin FK) y `isActive`, y crea los únicos compuestos.
  - `backend/prisma/migrations/` no tiene esa migración. Tiene `0_init` (con `Location_name_key`) y `add_company_tenancy` (`companyId` nullable con FK).
  - Las dos historias de migraciones chocan, así que hay que verificar la base antes de escribir la migración (Decisión 4).

### Dependencias
- Company y registro (HU-01): Done.
- Auth, rol y `companyId` en el token (HU-2.2): Done.
- Estructura de centros de costos: pendiente (Decisión 1).
- **Bloquean el diseño:** la Decisión 1 y la verificación de la base (Decisión 4).
- Habilita HU-05, HU-06 y HU-08. El frontend (HU-3.2) tendrá que adaptarse a `/api/v1/locations`, al envelope y a los códigos `LOCATION_*`.

### Diferencias con el borrador del 2026-12-19
- **Se conserva:** crear, listar y editar; validaciones; unicidad por empresa; aislamiento por token; test con dos empresas; Swagger; envelope.
- **Cambia:**
  - El centro de costos pasa a ser una decisión (la tarjeta pide definir su estructura).
  - Eliminar y desactivar pasan a ser decisiones.
  - Los criterios [C] del borrador que no salen de la tarjeta pasan a [P] o [F].
- **Sale:** el `DELETE` por defecto; `AuditLog` y `activeEmployeesCount` quedan como opcionales.

### Inconsistencias
1. Base compartida vs `backend/prisma/migrations`: la migración del frontend `1_locations_and_ai_cache` cambió `Location` de forma incompatible con la del backend.
2. La tarjeta pide definir y relacionar los centros de costos, pero hoy el centro de costos es solo el campo `costCenterCode`.
3. Según el comentario de Maryuris, la app Next permite borrar sedes; la tarjeta del backend no lo pide.
4. La app Next usa 400 para "última sede activa" y 403 para "sede de otra empresa". El 404 vs 403 sigue sin decidir en `memory.md`.
5. `requirements.md` dice `tenantId`; el backend usa `companyId` (D-05). No hay que cambiar nada.
6. Maryuris dice que el `companyId="default"` depende de HU-00, pero el backend ya tiene `Company` real (HU-01).

### Decisiones para el responsable (recomendada primero)
1. **Estructura del centro de costos.** a) Campo `costCenterCode` de `Location`, único por empresa: es lo que ya usan la app, los reportes y las sedes reales (075, 046, 062, 077), y es lo más simple. b) Tabla `CostCenter` aparte, con varios por sede. c) Esperar la definición del equipo.
2. **Eliminar sedes.** a) Sin `DELETE`; solo desactivar con `isActive`. b) `DELETE` como en la app Next, con 409 si la sede tiene empleados o turnos o es la última activa.
3. **Sede de otra empresa.** a) 404, igual que si no existiera. b) 403.
4. **Migración y base compartida.** a) Verificar primero en la base de desarrollo cómo está `Location`, y luego escribir una migración aditiva que sirva en ambos casos (`IF NOT EXISTS`, únicos compuestos, sin borrar nada). b) Si la base ya tiene `'default'`, aplazar la FK hasta el backfill. c) Pedir al frontend que sincronice su schema antes.
5. **Paginación.** a) `?page` y `?pageSize` (20 por defecto, máximo 100) con `meta`. b) Lista completa, sin paginación.
6. **`activeEmployeesCount`.** a) Fuera (depende de HU-05). b) Incluirlo.
7. **Auditoría.** a) `AuditLog` en crear, editar y activar/desactivar, de forma mínima. b) Dejarla para HU-08.
8. **Rol EMPLOYEE.** a) Solo lectura de las sedes activas, con `id`, `name` y `costCenterCode`. b) 403 hasta que lo pidan HU-05 o HU-06.

### Aprobación
Aprobado por Santiago Otalora el 2026-12-20: todas las decisiones con la opción a). 1 centro de costos = campo `costCenterCode` único por empresa · 2 sin DELETE, solo desactivar · 3 otra empresa → 404 · 4 verificar `Location` en la BD de desarrollo y migración aditiva válida en ambos casos · 5 paginación 20/100 con `meta` · 6 sin `activeEmployeesCount` · 7 `AuditLog` mínimo en crear/editar/activar · 8 EMPLOYEE solo lectura de sedes activas (`id`, `name`, `costCenterCode`).

### Fuera de alcance
- UI de sedes (HU-3.2).
- Colaboradores y turnos (HU-05/06), incluida la validación de que no se asignen sedes inactivas.
- Conteo de turnos.
- Backfill de Action Fitness.
- Pasar `companyId` a NOT NULL en todo el schema.
- Administración global de sedes por el SUPER_ADMIN.
- Aplicar migraciones en la base compartida.
- Modificar el frontend o Trello.

## 2. Diseño técnico — HU-3.1

Autor: backend-arquitecto · Solicitado por: Santiago Otalora · Fecha: 2026-12-20 · Estado: **pendiente de aprobación** (decisiones C-1..C-9 al final).
Base: §1 aprobado (decisiones 1–8 con la opción a). No se añaden librerías ni patrones nuevos; todo reutiliza lo que ya existe en HU-01 y HU-2.2.

> **Revisión 2026-12-20 (ADR-004, propuesta):** la reconciliación de migraciones con la base compartida (`backend/docs/adr/ADR-004-reconciliacion-migraciones-bd-compartida.md`) cambia este diseño: HU-3.1 **ya no tiene migración propia** (`isActive`, quitar `Location_name_key` y los únicos por empresa llegan con la copia de `1_locations_and_ai_cache` del frontend); `Location.companyId` pasa a `String @default("default")` sin FK; C-1 y los cambios de HU-01 y `legacy-compat` pasan a ADR-004 (§2.4) y se hacen como **paso 0**. Las secciones afectadas abajo están marcadas "(ADR-004)". Si ADR-004 se rechaza, vale el texto anterior (historial de git).

### 0. Hechos verificados que condicionan el diseño (2026-12-20)
- `schema.prisma` hoy: `Location.name String @unique` (índice `Location_name_key`, único en **toda** la BD), `companyId String?` con FK a `Company` (`ON DELETE RESTRICT`) e índice `Location_companyId_idx`, sin `isActive`. BD local `nomiflex_dev` igual, 0 filas.
- La migración del frontend `1_locations_and_ai_cache` (`origin/frontend`) ya hizo en la base compartida: `DROP INDEX "Location_name_key"`, `isActive BOOLEAN NOT NULL DEFAULT true`, `companyId NOT NULL DEFAULT 'default'` (sin FK) y los únicos `Location_companyId_name_key` y `Location_companyId_costCenterCode_key`. Esos nombres coinciden con los que Prisma genera para `@@unique([companyId, name])` y `@@unique([companyId, costCenterCode])`, así que se reutilizan tal cual.
- La app Next de `origin/integration/frontend-to-develop` declara `name @unique`, pero ningún archivo de `src/` busca sedes por nombre con `findUnique` (`git grep` sin resultados): quitar el índice global no rompe a nadie que escriba hoy en la BD.
- `AuditLog` ya existe con `userId`, `action`, `resource`, `oldValues`, `newValues`, `ipAddress`, `companyId`. `auth` lo usa con su puerto propio `AuthAuditLog`.
- El registro de HU-01 (`PrismaCompanyRegistrationRepository`) traduce el error de Prisma `P2002` (= "violación de un índice único") al crear la sede en `LocationNameTakenError`, y `test/companies-register.int-spec.ts:157` comprueba ese 409.
- El DTO del registro valida la sede con reglas distintas a las de esta HU: `name` 2–100 y `costCenterCode` `^[A-Za-z0-9-]{1,20}$` (sin guion bajo). HU-3.1 criterio 7: `name` 2–80 y `[A-Za-z0-9_-]{1,20}` (ver C-2).
- El interceptor de respuesta mete todo dentro de `data`; todavía no hay forma de enviar `meta` (ver C-6).
- **(ADR-004)** El conflicto de `20261218120000_add_company_tenancy` con la base compartida lo resuelve ADR-004: la carpeta del backend copia `1_`–`3_` del frontend, renombra las suyas a `4_…` y reescribe `add_company_tenancy` sin líneas de `Location`. Después de ADR-004, `Location` en el backend es igual que en la base real: `companyId String @default("default")` sin FK, `isActive`, sin `Location_name_key` y con `Location_companyId_name_key` y `Location_companyId_costCenterCode_key`.

### Visión general (en palabras simples)
1. El ADMIN llama a `/api/v1/locations` con su access token. El guard JWT global ya pone el `Actor` (quién es, su rol y su `companyId`) en la petición; `@Roles()` decide si su rol puede usar la ruta.
2. El controller valida el cuerpo con un DTO y llama a **un caso de uso** (una clase por acción).
3. El caso de uso saca el `companyId` del `Actor` (nunca del cuerpo ni de la URL), aplica las reglas (sede existe en mi empresa, nombre y código libres, no es la última activa) y llama al **repositorio**.
4. El repositorio (Prisma) siempre filtra por `companyId` y, cuando escribe, guarda también la fila de `AuditLog` en la **misma transacción** (transacción = varias operaciones que se guardan todas juntas o ninguna).
5. El interceptor envuelve la respuesta en `{ success, data, error }` y, en los listados, añade `meta: { page, pageSize, total }`.

### Módulos y archivos (por capa)

#### Estructura (solo lo que crea o modifica HU-3.1)
```
backend/
├── prisma/                                                       (ADR-004, paso 0) sin migración propia; schema.prisma ya alineado
├── src/
│   ├── app.module.ts                                             (MOD) importa LocationsModule
│   ├── common/
│   │   ├── domain/location-policy.ts                             (NUEVO, C-2) límites de name y costCenterCode
│   │   └── presentation/
│   │       ├── paginated.ts                                      (NUEVO, C-6) clase Paginated + PageMeta
│   │       ├── response-envelope.interceptor.ts (+spec)          (MOD, C-6) añade meta si la respuesta es Paginated
│   │       └── api-envelope.ts                                   (MOD, C-6) helper Swagger ApiPaginatedResponse
│   └── modules/
│       ├── companies/                                            (MOD, C-2) ver "Impacto en HU-01" (lo de C-1 se hace en ADR-004)
│       └── locations/                                            (NUEVO)
│           ├── domain/
│           │   ├── location.ts
│           │   ├── location-errors.ts
│           │   └── location.repository.ts
│           ├── application/
│           │   ├── require-company-id.ts
│           │   ├── create-location.use-case.ts (+spec)
│           │   ├── list-locations.use-case.ts (+spec)
│           │   ├── list-active-locations.use-case.ts (+spec)
│           │   ├── get-location.use-case.ts (+spec)
│           │   ├── update-location.use-case.ts (+spec)
│           │   └── change-location-status.use-case.ts (+spec)
│           ├── infrastructure/
│           │   └── prisma-location.repository.ts (+spec)
│           ├── presentation/
│           │   ├── locations.controller.ts
│           │   └── dto/
│           │       ├── location-requests.dto.ts (+spec)
│           │       └── location-responses.dto.ts
│           └── locations.module.ts
└── test/
    ├── locations.int-spec.ts                                     (NUEVO)
    └── locations-tenancy.int-spec.ts                             (NUEVO, dos empresas)
```
(ADR-004) `companies-register.int-spec.ts` y `legacy-compat.int-spec.ts` se modifican en el paso 0 (ADR-004 §2.4), no en esta HU.
No se crea `CostCenter` (decisión 1 a), ni `DELETE` (decisión 2 a), ni `activeEmployeesCount` (decisión 6 a). `LocationsModule` no exporta nada todavía: HU-05/06 exportarán lo que necesiten para validar `locationId` cuando se diseñen (§3.3.2).

#### Común (`common/`) — afecta a todos los módulos (avisar a Yesid, C-9)
- `common/domain/location-policy.ts` (C-2) — constantes puras, sin Nest ni Prisma, igual que `password-policy.ts`:
  `LOCATION_NAME_MIN_LENGTH = 2`, `LOCATION_NAME_MAX_LENGTH = 80`, `COST_CENTER_CODE_PATTERN = /^[A-Za-z0-9_-]{1,20}$/`.
  Va en `common/` porque la usan **dos** módulos: `companies` (sede inicial del registro) y `locations`. Así la sede que crea el registro siempre cumple las mismas reglas que la que crea o edita el ADMIN (criterio 7).
- `common/presentation/paginated.ts` (C-6) — `PageMeta { page: number; pageSize: number; total: number }` y `class Paginated<T> { constructor(readonly items: T[], readonly meta: PageMeta) {} }`. Un controller que devuelve una lista paginada devuelve un `Paginated`.
- `response-envelope.interceptor.ts` (C-6) — si lo que devuelve el controller es `instanceof Paginated`, responde `{ success: true, data: items, error: null, meta }`; si no, igual que hoy. Comentario de una línea explicando el porqué (contrato AGENTS §5).
- `api-envelope.ts` (C-6) — `ApiPaginatedResponse(status, itemDto, description)`: igual que `ApiEnvelopeResponse` pero con `data: array` de `itemDto` y la propiedad `meta`.

#### `locations` — domain (TypeScript puro)
- `location.ts`
  - `interface Location { id; companyId: string; name; costCenterCode; isActive: boolean; createdAt: Date; updatedAt: Date }` — la sede tal como la ve el resto del código (nunca el tipo de Prisma).
- `location-errors.ts` — errores de dominio (`extends DomainError`, como `company-errors.ts`):
  | Clase | `kind` | `code` | Mensaje |
  |---|---|---|---|
  | `LocationNotFoundError` | NOT_FOUND | `LOCATION_NOT_FOUND` | "Sede no encontrada" |
  | `LocationNameTakenError` | CONFLICT | `LOCATION_NAME_TAKEN` | "Ya existe una sede con ese nombre en tu empresa" |
  | `LocationCostCenterTakenError` | CONFLICT | `LOCATION_COST_CENTER_TAKEN` | "Ya existe una sede con ese código de centro de costos en tu empresa" |
  | `LastActiveLocationError` | CONFLICT | `LAST_ACTIVE_LOCATION` | "No puedes desactivar la última sede activa de tu empresa" |
  | `EmptyLocationUpdateError` | VALIDATION | `LOCATION_UPDATE_EMPTY` | "Envía al menos un campo para actualizar: name o costCenterCode" |
  | `CompanyRequiredError` | FORBIDDEN | `COMPANY_REQUIRED` | "No tienes permisos para realizar esta acción" |
  Ningún mensaje incluye datos de otra empresa (criterio 16).
- `location.repository.ts` — **puerto** (clase abstracta usada como token de inyección). **Todos** los métodos reciben `companyId` como primer parámetro obligatorio (AGENTS §6.3):
  ```ts
  export interface LocationAudit { actorUserId: string; ipAddress: string | null }
  export interface LocationListFilter { isActive?: boolean; page: number; pageSize: number }

  export abstract class LocationRepository {
    /** Sede con ese id SOLO si es de la empresa; si no, null (otra empresa = inexistente). */
    abstract findById(companyId: string, id: string): Promise<Location | null>;
    /** Página ordenada por nombre y total de filas con el mismo filtro. */
    abstract list(companyId: string, filter: LocationListFilter): Promise<{ items: Location[]; total: number }>;
    /** ¿Hay otra sede de la empresa con ese nombre, sin distinguir mayúsculas? Incluye inactivas. */
    abstract nameExists(companyId: string, name: string, exceptId?: string): Promise<boolean>;
    /** Igual para costCenterCode. */
    abstract costCenterCodeExists(companyId: string, code: string, exceptId?: string): Promise<boolean>;
    /** Crea la sede (activa) + AuditLog CREATE_LOCATION en una transacción. */
    abstract create(companyId: string, data: { name: string; costCenterCode: string }, audit: LocationAudit): Promise<Location>;
    /** Cambia name y/o costCenterCode + AuditLog UPDATE_LOCATION en una transacción. null si no es de la empresa. */
    abstract update(companyId: string, id: string, changes: { name?: string; costCenterCode?: string }, audit: LocationAudit): Promise<Location | null>;
    /** Activa o desactiva + AuditLog en una transacción. Al desactivar lanza LastActiveLocationError si es la última activa. */
    abstract changeStatus(companyId: string, id: string, isActive: boolean, audit: LocationAudit): Promise<Location | null>;
  }
  ```
  Por qué la regla "última sede activa" se comprueba dentro del repositorio: la cuenta de sedes activas y el cambio tienen que ir en la **misma** transacción y con un bloqueo (C-4); el proyecto no tiene un "ejecutor de transacciones" en `application` y crear uno sería una abstracción nueva (§3.3.3). El repositorio lanza el error **de dominio**, así que el caso de uso y el filtro no cambian. Es el mismo enfoque que HU-2.2 usa en `rotate`/`enableTotp`.

#### `locations` — application (una clase por caso de uso, `@Injectable()`)
- `require-company-id.ts` — `requireCompanyId(actor: Actor): string`: devuelve `actor.companyId` o lanza `CompanyRequiredError`. Defensa extra: `@Roles` ya bloquea al SUPER_ADMIN, pero TypeScript necesita saber que `companyId` no es null. Se queda en `locations` hasta que un segundo módulo lo use (entonces pasa a `common/application`).

| Caso de uso | Entrada | Pasos | Salida | Errores |
|---|---|---|---|---|
| `CreateLocationUseCase` | `actor`, `{ name, costCenterCode }`, `ipAddress` | 1. `companyId = requireCompanyId(actor)` · 2. `nameExists` ⇒ 409 nombre · 3. `costCenterCodeExists` ⇒ 409 código · 4. `create(..., { actorUserId: actor.userId, ipAddress })` | `Location` | `LOCATION_NAME_TAKEN`, `LOCATION_COST_CENTER_TAKEN` |
| `ListLocationsUseCase` | `actor`, `{ isActive?, page, pageSize }` | `list(companyId, filtro)` | `{ items, total }` | — |
| `ListActiveLocationsUseCase` | `actor`, `{ page, pageSize }` | `list(companyId, { isActive: true, page, pageSize })` | `{ items, total }` (el controller expone solo 3 campos) | — |
| `GetLocationUseCase` | `actor`, `id` | `findById` ⇒ null ⇒ 404 | `Location` | `LOCATION_NOT_FOUND` |
| `UpdateLocationUseCase` | `actor`, `id`, `{ name?, costCenterCode? }`, `ipAddress` | 1. sin ningún campo ⇒ 400 · 2. `findById` ⇒ 404 · 3. si `name` viene, `nameExists(companyId, name, id)` ⇒ 409 · 4. igual con el código · 5. `update` (null ⇒ 404) | `Location` | `LOCATION_UPDATE_EMPTY`, `LOCATION_NOT_FOUND`, 409 de nombre o código |
| `ChangeLocationStatusUseCase` | `actor`, `id`, `isActive`, `ipAddress` | 1. `findById` ⇒ 404 · 2. si ya tiene ese estado, devuelve la sede sin escribir ni auditar (C-8) · 3. `changeStatus` (null ⇒ 404) | `Location` | `LOCATION_NOT_FOUND`, `LAST_ACTIVE_LOCATION` |

Orden de las comprobaciones: primero nombre, después código. Si ambos están repetidos responde el 409 del nombre (determinista y documentado).

#### `locations` — infrastructure
- `prisma-location.repository.ts` — `PrismaLocationRepository extends LocationRepository`. Solo Prisma normal, sin `$queryRaw`.
  - **Todas** las consultas llevan `companyId` en el `where` (y en el `data` del `create`). `findById`: `findFirst({ where: { id, companyId } })`.
  - `list`: `findMany({ where: { companyId, ...(isActive !== undefined && { isActive }) }, orderBy: { name: 'asc' }, skip: (page - 1) * pageSize, take: pageSize })` y `count({ where })` con el mismo `where`, ambos dentro de `$transaction([...])` (forma de lista: las dos lecturas ven los mismos datos).
  - `nameExists` / `costCenterCodeExists`: `findFirst({ where: { companyId, name: { equals: name, mode: 'insensitive' }, ...(exceptId && { id: { not: exceptId } }) }, select: { id: true } })`. `mode: 'insensitive'` = Prisma compara sin distinguir mayúsculas ("Norte" = "norte"); ya se usa en el registro para el correo (C-3).
  - `create`: `$transaction(async (tx) => { const loc = await tx.location.create({ data: { ...data, companyId } }); await tx.auditLog.create(...); return loc; })`.
  - `update`: dentro de `$transaction(async (tx) => …)`: lee la fila con `findFirst({ where: { id, companyId } })` (null ⇒ devuelve null), hace `tx.location.update({ where: { id, companyId }, data: changes })`, escribe el `AuditLog` con los valores anteriores y nuevos **solo de los campos que cambian**.
  - `changeStatus` (desactivar = la parte avanzada; lleva comentario en español en el código):
    1. Abre `$transaction(async (tx) => …)`.
    2. **Bloqueo (C-4):** `tx.company.update({ where: { id: companyId }, data: { updatedAt: new Date() } })`. Actualizar una fila hace que PostgreSQL la "bloquee" hasta que termine la transacción: si dos ADMIN de la misma empresa desactivan sedes a la vez, el segundo espera a que el primero termine y luego cuenta con los datos ya guardados. Sin esto, los dos podrían contar "2 activas" al mismo tiempo y dejar la empresa con 0.
    3. Lee la sede (`findFirst` con `id` y `companyId`; null ⇒ devuelve null).
    4. Si `isActive === false`: `count({ where: { companyId, isActive: true } })`; si es `<= 1` lanza `LastActiveLocationError` (la transacción se deshace y no se guarda nada).
    5. `update` del `isActive` + `AuditLog` (`DEACTIVATE_LOCATION` o `ACTIVATE_LOCATION`).
    Activar no necesita el bloqueo (no puede dejar la empresa sin sedes); se hace sin el paso 2.
  - **Traducción de `P2002`** en `create` y `update`: solo pasa si dos peticiones guardan lo mismo a la vez (el caso de uso ya comprobó antes). Se captura fuera de la transacción y se averigua qué campo chocó:
    ```ts
    // Dos peticiones a la vez pasaron la comprobación previa: la BD rechazó la segunda.
    if (isUniqueViolation(e)) {
      throw (await this.nameExists(companyId, data.name, id)) ? new LocationNameTakenError() : new LocationCostCenterTakenError();
    }
    ```
    (En `create`, `id` es `undefined`. En `update`, si no vino `name` el choque solo puede ser del código: se comprueba `changes.name !== undefined` antes de llamar a `nameExists`. `isUniqueViolation` = la misma función de 3 líneas del repositorio de registro; se copia en este archivo, no se comparte entre módulos.)
  - **`AuditLog` (decisión 7 a, C-7):** `{ action, resource: 'Location:<id>', userId: audit.actorUserId, companyId, ipAddress: audit.ipAddress, oldValues, newValues }`. Acciones: `CREATE_LOCATION` (new: name, costCenterCode, isActive), `UPDATE_LOCATION` (old/new solo de los campos cambiados), `ACTIVATE_LOCATION` / `DEACTIVATE_LOCATION` (old/new `{ isActive }`). Formato verbo_sustantivo, como los ejemplos del comentario de `AuditLog` en el schema (`UPDATE_EMPLOYEE`, `CLOSE_PERIOD`). Sin puerto nuevo: es el mismo repositorio, dentro de la misma transacción.
  - Mapea la fila de Prisma a `Location` con una función `toLocation(row)` en el mismo archivo. (ADR-004) `companyId` llega como `string` (NOT NULL); nunca se depende de su default `'default'`: `create` siempre pasa el `companyId` del actor.

#### `locations` — presentation
- `dto/location-requests.dto.ts` (class-validator + Swagger; `forbidNonWhitelisted` ya está global ⇒ cualquier campo desconocido, incluido `companyId` o `isActive` en el alta, da 400):
  | DTO | Campo | Reglas |
  |---|---|---|
  | `CreateLocationRequestDto` | `name` | `@Transform(trim)`, `@IsString`, `@Length(LOCATION_NAME_MIN_LENGTH, LOCATION_NAME_MAX_LENGTH)` · "El nombre de la sede debe tener entre 2 y 80 caracteres" |
  | | `costCenterCode` | `@Transform(trim)`, `@IsString`, `@Matches(COST_CENTER_CODE_PATTERN)` · "El código de centro de costos debe tener de 1 a 20 letras, números, guiones o guion bajo" |
  | `UpdateLocationRequestDto` | `name?`, `costCenterCode?` | las mismas reglas con `@IsOptional()`; "al menos uno" lo comprueba el caso de uso (`EmptyLocationUpdateError`) porque class-validator no valida "uno de dos campos" sin un validador propio |
  | `ChangeLocationStatusRequestDto` | `isActive` | `@IsBoolean()` obligatorio · "isActive debe ser true o false" |
  | `ListLocationsQueryDto` | `page?` | `@Type(() => Number)`, `@IsInt`, `@Min(1)`, por defecto 1 |
  | | `pageSize?` | `@Type(() => Number)`, `@IsInt`, `@Min(1)`, `@Max(100)`, por defecto 20 (decisión 5 a) |
  | | `isActive?` | `@Transform`: `'true'` ⇒ `true`, `'false'` ⇒ `false`, otro valor se deja igual; `@IsBoolean()`. Ojo: **no** usar `@Type(() => Boolean)`: convierte el texto `'false'` en `true` |
  | `PaginationQueryDto` | `page?`, `pageSize?` | igual que arriba, sin `isActive` (para `GET /locations/active`) |
  `trim` es la misma función de una línea del DTO del registro (se repite en este archivo). `PaginationQueryDto` vive en `locations` hasta que HU-05 lo necesite (entonces pasa a `common/presentation`).
- `dto/location-responses.dto.ts`:
  - `LocationResponseDto { id, name, costCenterCode, isActive, createdAt, updatedAt }` con `static from(l: Location)`. No incluye `companyId` (el cliente ya sabe su empresa y así no se filtra nada).
  - `LocationOptionResponseDto { id, name, costCenterCode }` con `static from(l: Location)` (decisión 8 a).
- `locations.controller.ts` — `@ApiTags('locations')`, `@ApiBearerAuth()`, `@Controller('locations')`. Cada handler lleva su `@Roles(...)`, `@ApiOperation({ summary: 'HU-3.1 …' })`, `ApiEnvelopeResponse`/`ApiPaginatedResponse` y `@ApiResponse` de cada error. Obtiene `@CurrentActor() actor` y, en las escrituras, `@Ip() ip: string` (se pasa `ip || null`). Sin lógica de negocio. **`@Get('active')` se declara antes que `@Get(':id')`**: Nest prueba las rutas en orden y, si no, tomaría "active" como un id. El `:id` no se valida como UUID: cualquier texto que no sea una sede de la empresa da el mismo 404 (decisión 3 a).
- `locations.module.ts` — `controllers: [LocationsController]`, los 6 casos de uso y `{ provide: LocationRepository, useClass: PrismaLocationRepository }`. `PrismaModule` ya es global (igual que en `companies`).

#### Impacto en HU-01 (`companies`) — depende de C-2
- **(ADR-004) Lo que era C-1** (quitar `LocationNameTakenError` de `companies`, el 409 del controller y reemplazar el test "RNF-05: nombre de sede repetido") se hace en el paso 0, ADR-004 §2.4, porque es la copia de `1_` la que quita el índice global. Cuando empiece HU-3.1 ya estará hecho; el `LocationNameTakenError` de `locations` es una clase nueva con el mismo código `LOCATION_NAME_TAKEN`.
- **C-2 (mismas reglas de sede):** `LocationDataDto` del registro usa `location-policy.ts`: `name` 2–80 (antes 100) y código con guion bajo permitido. Cambio de contrato de HU-01: un nombre de 81–100 caracteres pasa a dar 400. Añadir los dos casos al `register-company.request.dto.spec.ts`.

### Modelo de datos y migración

#### (ADR-004) Sin cambios propios en `schema.prisma` ni migración
El `Location` que usa esta HU es el que deja ADR-004 (§2.3), igual al de la base real:
```prisma
model Location {
  id             String     @id @default(uuid())
  // BD compartida (ADR-004): el frontend escribe 'default'. Sin FK a Company hasta el backfill de Action Fitness.
  // El backend SIEMPRE pasa el companyId del JWT; nunca depende de este default.
  companyId      String     @default("default")
  name           String     // único por empresa (@@unique), ya no en toda la BD
  costCenterCode String     // centro de costos; único por empresa (decisión 1)
  isActive       Boolean    @default(true) // false = sede desactivada; nunca se borra (decisión 2)
  createdAt      DateTime   @default(now())
  updatedAt      DateTime   @updatedAt
  employees      Employee[]
  workLogs       WorkLog[]

  @@unique([companyId, costCenterCode]) // "Location_companyId_costCenterCode_key" (creado por 1_)
  @@unique([companyId, name])           // "Location_companyId_name_key" (creado por 1_)
  @@index([companyId])
}
```
- `isActive`, la eliminación de `Location_name_key` y los dos únicos por empresa vienen de `1_locations_and_ai_cache` (copiada del frontend en ADR-004). HU-3.1 **no crea migración** y la que proponía la versión anterior (`20261220120000_location_status_and_company_uniques`) se descarta.
- Aislamiento: las sedes del frontend tienen `companyId = 'default'`; los `id` de `Company` son UUID, así que ninguna empresa del backend las ve. Sin FK, la pertenencia la garantizan el repositorio (`companyId` obligatorio en todo `where` y `create`) y el test de dos empresas.
- Unicidad: el índice único compuesto distingue mayúsculas; la comparación sin mayúsculas la hace la aplicación (C-3).
- `test/helpers/test-prisma.ts` no cambia (`Location` y `AuditLog` ya están en el `TRUNCATE`).

### Contrato HTTP

Prefijo `/api/v1`. Todas las rutas exigen `Authorization: Bearer <accessToken>` (ninguna es `@Public()`). Respuestas con el envelope `{ success, data, error }`; las listas añaden `meta`. Sin token o con token inválido ⇒ 401 "No autenticado" / "Sesión inválida o expirada". Rol no permitido (incluido SUPER_ADMIN en todas) ⇒ 403 "No tienes permisos para realizar esta acción".

| Método | Ruta | Roles | Request | Respuesta y códigos |
|---|---|---|---|---|
| POST | `/api/v1/locations` | ADMIN | body `{ "name": "Sede Norte", "costCenterCode": "075" }` | **201** `data: LocationResponse` · 400 validación o campo desconocido · 401 · 403 · 409 `LOCATION_NAME_TAKEN` / `LOCATION_COST_CENTER_TAKEN` |
| GET | `/api/v1/locations?page=1&pageSize=20&isActive=true` | ADMIN | query: `page` (≥1, def. 1), `pageSize` (1–100, def. 20), `isActive` (`true`/`false`, opcional; sin él, todas) | **200** `data: LocationResponse[]`, `meta: { page, pageSize, total }`, orden por `name` ascendente · 400 query inválida · 401 · 403 |
| GET | `/api/v1/locations/active?page=1&pageSize=100` | ADMIN, EMPLOYEE | query: `page`, `pageSize` (sin `isActive`: enviarlo ⇒ 400) | **200** `data: LocationOption[]` (solo activas), `meta` · 400 · 401 · 403 |
| GET | `/api/v1/locations/:id` | ADMIN | — | **200** `data: LocationResponse` · 401 · 403 · 404 `LOCATION_NOT_FOUND` (no existe o es de otra empresa) |
| PATCH | `/api/v1/locations/:id` | ADMIN | body con uno o ambos: `{ "name"?: "...", "costCenterCode"?: "..." }` | **200** `data: LocationResponse` · 400 validación o cuerpo vacío (`LOCATION_UPDATE_EMPTY`) · 401 · 403 · 404 · 409 nombre/código |
| PATCH | `/api/v1/locations/:id/status` | ADMIN | body `{ "isActive": false }` | **200** `data: LocationResponse` (si ya tenía ese estado, 200 sin cambios) · 400 · 401 · 403 · 404 · 409 `LAST_ACTIVE_LOCATION` |

Formas:
```jsonc
// LocationResponse (ADMIN)
{ "id": "uuid", "name": "Sede Norte", "costCenterCode": "075", "isActive": true,
  "createdAt": "2026-12-20T15:00:00.000Z", "updatedAt": "2026-12-20T15:00:00.000Z" }
// LocationOption (ADMIN y EMPLOYEE, formularios de turnos y colaboradores)
{ "id": "uuid", "name": "Sede Norte", "costCenterCode": "075" }
// Lista
{ "success": true, "data": [ /* ... */ ], "error": null, "meta": { "page": 1, "pageSize": 20, "total": 4 } }
// Error
{ "success": false, "data": null, "error": "Ya existe una sede con ese nombre en tu empresa" }
```
Página fuera de rango (p. ej. `page=9` con 4 sedes) ⇒ 200 con `data: []` y el `total` real.

**Resumen para el frontend (HU-3.2):** las rutas cambian de `/api/locations` (Next) a `/api/v1/locations`; el listado viene paginado con `meta`; el ADMIN usa `GET /locations` y los formularios de turnos usan `GET /locations/active?pageSize=100`; editar nombre/código (`PATCH /:id`) y activar/desactivar (`PATCH /:id/status`) son rutas separadas; no hay `DELETE` (se desactiva); el 409 de duplicado ya no trae el objeto `existing` y "última sede activa" pasa de 400 a 409; no hay `activeEmployeesCount` ni `currentPeriodWorkLogsCount`; las fechas van en ISO UTC; los mensajes de error se muestran tal cual (vienen en español).

### Seguridad y multitenancy
- **Origen de `companyId` y del actor:** solo del access token verificado contra la BD en cada petición (guard global, HU-2.2 B-5). Ningún DTO acepta `companyId`, `userId` ni `role` (`forbidNonWhitelisted` ⇒ 400). `requireCompanyId` es una segunda barrera si algún día un actor sin empresa llegara al caso de uso.
- **Pertenencia:** toda lectura y escritura filtra por `id` **y** `companyId` juntos. Sede de otra empresa = sede inexistente ⇒ mismo 404 y mismo mensaje (decisión 3 a): un ADMIN no puede saber si un id existe en otra empresa.
- **Roles:** `@Roles('ADMIN')` en crear, listar todo, detalle, editar y estado; `@Roles('ADMIN', 'EMPLOYEE')` solo en `GET /locations/active`. SUPER_ADMIN ⇒ 403 en todas (decisión 8 a). Coordinador (HU-04) se añadirá en `@Roles()` sin cambiar el diseño.
- **Transacciones:** crear, editar y cambiar estado guardan la sede y su `AuditLog` juntos (si falla la auditoría, no se guarda el cambio). Desactivar bloquea la fila de la empresa antes de contar (C-4).
- **Unicidad:** comprobación sin mayúsculas en la aplicación + índice único compuesto en la BD como red de seguridad (C-3).
- **Auditoría:** `AuditLog` con usuario, empresa, IP y valores antes/después; sin datos sensibles (una sede no tiene ninguno).
- **Respuestas:** DTO propio; nunca el modelo Prisma; sin `companyId`.
- **Logs:** ningún `console.error`; el filtro global ya registra solo tipo y código de los errores inesperados.
- **Rate limit:** el global de 100 peticiones/min por IP (HU-01) ya cubre estas rutas; ningún criterio pide más.
- **Paginación (SEC-07):** `pageSize` máximo 100 ⇒ ninguna petición devuelve la tabla entera.

### Errores de dominio → HTTP
| Origen | Código / condición | HTTP | Mensaje (`error`) |
|---|---|---|---|
| ValidationPipe | DTO o query inválidos, campo desconocido | 400 | "Datos inválidos: …" |
| Dominio | `LOCATION_UPDATE_EMPTY` | 400 | "Envía al menos un campo para actualizar: name o costCenterCode" |
| Guard JWT | sin token / token inválido o revocado | 401 | "No autenticado" / "Sesión inválida o expirada" |
| RolesGuard | rol no permitido (SUPER_ADMIN, EMPLOYEE en escrituras) | 403 | "No tienes permisos para realizar esta acción" |
| Dominio | `COMPANY_REQUIRED` (actor sin empresa) | 403 | "No tienes permisos para realizar esta acción" |
| Dominio | `LOCATION_NOT_FOUND` (no existe o es de otra empresa) | 404 | "Sede no encontrada" |
| Dominio | `LOCATION_NAME_TAKEN` | 409 | "Ya existe una sede con ese nombre en tu empresa" |
| Dominio | `LOCATION_COST_CENTER_TAKEN` | 409 | "Ya existe una sede con ese código de centro de costos en tu empresa" |
| Dominio | `LAST_ACTIVE_LOCATION` | 409 | "No puedes desactivar la última sede activa de tu empresa" |
| Throttler | ráfaga | 429 | "Demasiadas solicitudes. Intenta de nuevo más tarde." |
| Otro | inesperado | 500 | "Error interno del servidor" |
El filtro global no cambia: ya traduce `NOT_FOUND`, `CONFLICT`, `VALIDATION` y `FORBIDDEN`.

### Plan de pruebas (unitarias, integración, dos empresas)

Unitarias (`npm run test`, sin BD; casos de uso con el repositorio simulado con `vi.fn()`):
| Archivo | Casos | Criterios |
|---|---|---|
| `locations/application/create-location.use-case.spec.ts` | usa el `companyId` del actor (nunca otro); nombre repetido ⇒ `LocationNameTakenError` y no llama a `create`; código repetido ⇒ `LocationCostCenterTakenError`; ambos repetidos ⇒ error de nombre; pasa `actorUserId` e IP al repositorio; actor sin empresa ⇒ `CompanyRequiredError` | 1, 11 |
| `.../update-location.use-case.spec.ts` | sin campos ⇒ `EmptyLocationUpdateError`; `findById` null ⇒ 404; `nameExists` recibe `exceptId = id` (renombrar a su propio nombre con otras mayúsculas está permitido); solo comprueba el campo que viene; `update` null ⇒ 404 | 3, 11 |
| `.../change-location-status.use-case.spec.ts` | 404; mismo estado ⇒ devuelve la sede sin llamar a `changeStatus`; propaga `LastActiveLocationError` | 12, 13 |
| `.../list-locations.use-case.spec.ts`, `list-active-locations.use-case.spec.ts`, `get-location.use-case.spec.ts` | pasan `companyId` del actor, `page`, `pageSize`; la lista de activas fuerza `isActive: true`; detalle null ⇒ 404 | 2, 14 |
| `locations/infrastructure/prisma-location.repository.spec.ts` (Prisma simulado, como el spec del registro) | todos los `where` incluyen `companyId`; `nameExists` usa `mode: 'insensitive'` y `id: { not }`; `list` calcula `skip`/`take` y ordena por `name`; `create` escribe `AuditLog CREATE_LOCATION` en la misma transacción; desactivar llama a `company.update` **antes** de `count`; `count` = 1 ⇒ `LastActiveLocationError` y sin `location.update`; activar no bloquea; `P2002` ⇒ error de nombre o de código según `nameExists` | 5, 6, 7, 11, 13 |
| `locations/presentation/dto/location-requests.dto.spec.ts` (`plainToInstance` + `validate`) | `name` con espacios se recorta; 1 y 81 caracteres ⇒ error; 2 y 80 ⇒ ok; código `075`, `CC_01`, `A-1` ⇒ ok; `07 5`, `ñ`, 21 caracteres ⇒ error; `isActive` en query `'false'` ⇒ `false`, `'x'` ⇒ error; `pageSize` 0/101/`abc` ⇒ error; por defecto 1 y 20 | 7, decisión 5 |
| `common/presentation/response-envelope.interceptor.spec.ts` (MOD) | `Paginated` ⇒ `{ success, data: items, error: null, meta }`; objeto normal ⇒ igual que antes | decisión 5 |
| Specs de `companies` (MOD, C-2) | DTO del registro con nombre de 81 caracteres ⇒ error y código con `_` ⇒ ok. (ADR-004: quitar `LocationNameTakenError` ya se hizo en el paso 0) | C-2 |

Integración (`npm run test:int`, Supertest + `nomiflex_test`; `global-setup` aplica todas las migraciones (HU-3.1 no añade ninguna, ADR-004); ADMIN con `registerCompany` + `enrollTwoFactor`, EMPLOYEE con `createEmployeeUser` + `postLogin`, SUPER_ADMIN con `createSuperAdmin` + `enrollTwoFactor`):
| Archivo | Casos | Criterios |
|---|---|---|
| `test/locations.int-spec.ts` | ADMIN crea ⇒ 201, la fila tiene su `companyId` y `isActive = true`, y hay un `AuditLog CREATE_LOCATION` con `userId`, `companyId`, `resource`; cuerpo con `companyId` o `isActive` ⇒ 400; nombre repetido con otras mayúsculas (`"sede norte"`) ⇒ 409 nombre; código repetido ⇒ 409 código; nombre de una sede **inactiva** ⇒ 409; listado incluye la sede inicial del registro, ordenado por nombre, con `meta` correcto; `?isActive=false` ⇒ solo inactivas; `pageSize=2` con 3 sedes ⇒ 2 + `total: 3` y `page=2` ⇒ 1; `pageSize=101` ⇒ 400; detalle ⇒ 200; PATCH nombre ⇒ 200 + `AuditLog UPDATE_LOCATION` con old/new; PATCH `{}` ⇒ 400; desactivar con 2 activas ⇒ 200 + `AuditLog DEACTIVATE_LOCATION`; desactivar la última ⇒ 409 y sigue activa en BD; **dos desactivaciones simultáneas** (`Promise.all`) de las 2 únicas activas ⇒ un 200 y un 409 y queda 1 activa; reactivar ⇒ 200; EMPLOYEE: `GET /locations/active` ⇒ 200 con solo `id`, `name`, `costCenterCode` y solo activas, `POST`/`PATCH`/`GET /locations`/`GET /:id` ⇒ 403; SUPER_ADMIN en todas ⇒ 403; sin token ⇒ 401; ninguna respuesta contiene `companyId` | 1–3, 7, 8, 9, 11–15, decisión 7, 8 |
| `test/locations-tenancy.int-spec.ts` (**dos empresas A y B**) | ADMIN A lista ⇒ solo sedes de A (nunca ids de B), y `total` solo cuenta las de A; ADMIN A `GET /locations/<idB>` ⇒ 404 con el **mismo** cuerpo que un id inventado; `PATCH /locations/<idB>` y `PATCH /locations/<idB>/status` ⇒ 404 y la sede de B no cambia en BD (ni `AuditLog` nuevo); A y B crean una sede con el **mismo** nombre y código ⇒ 201 las dos; la regla de última activa cuenta solo las de la empresa (A con 1 activa no se ve afectada por las de B); EMPLOYEE de A en `/active` ⇒ solo activas de A | 5, 6, 16 |
(ADR-004) Los cambios de `test/companies-register.int-spec.ts` (dos empresas con el mismo nombre y código de sede ⇒ 201 y 201) y de `test/legacy-compat.int-spec.ts` (`INSERT` de `Location` al estilo Next ⇒ `companyId = 'default'` e `isActive = true`) se hacen en el paso 0 (ADR-004 §2.4).

Verificación manual (se registra en §3): la verificación de migraciones (reset local, `db:check`, simulación de la base real en `nomiflex_sim`) es la de ADR-004 §2.6, en el paso 0. Swagger en `/api/docs`: aparece el grupo `locations` con las 6 rutas, candado de Bearer, ejemplos y la forma de `meta`.

### Orden de implementación (pasos pequeños verificables)
0. **(ADR-004) Reconciliación de migraciones** (requiere ADR-004 aprobado y confirmación de Santiago para resetear `nomiflex_dev`): ADR-004 §5 pasos 1–7. ✔ checksums, `db:check` limpio, `test`, `test:int`, simulación `nomiflex_sim`.
1. **Schema y migración:** sin trabajo (hecho en el paso 0).
2. **Común:** `location-policy.ts`, `paginated.ts`, interceptor + spec, `ApiPaginatedResponse`. ✔ `test`, `lint`.
3. **HU-01 (C-2):** DTO del registro con `location-policy` y sus specs (lo de C-1 ya se hizo en el paso 0). ✔ `test` y `test:int` de HU-01 en verde.
4. **Dominio `locations`:** `location.ts`, `location-errors.ts`, `location.repository.ts`. ✔ `lint` (regla de capas).
5. **Repositorio Prisma:** `prisma-location.repository.ts` + spec (bloqueo, `P2002`, `AuditLog`). ✔ spec.
6. **Casos de uso:** `require-company-id.ts` y los 6 casos + specs. ✔ `test`.
7. **Presentación:** DTOs + spec, controller (orden de `active` antes de `:id`), `LocationsModule`, `app.module.ts`. ✔ `build`; Swagger revisado a mano.
8. **Integración:** `locations.int-spec.ts` y `locations-tenancy.int-spec.ts`. ✔ `test:int` completo en verde.
9. **Cierre:** `test`, `test:int`, `lint`, `build`; §3 del expediente; `memory.md` (cambio en `common/` y contrato de `meta`); progreso de Santiago; guía de estudio (C-9).

### Guía de estudio (§3.4.5)
**Sí la necesita:** tiene varios flujos (crear, listar paginado, editar, activar/desactivar) y dos conceptos nuevos para el equipo: el bloqueo de una fila dentro de una transacción para evitar carreras (C-4) y por qué `Location.companyId` no tiene FK (ADR-004). Propuesta: `backend/docs/guias/HU-3.1-guia-estudio.md`, corta, con orden de lectura (schema de `Location` y ADR-004 §2.2 → `location.repository.ts` → `create-location.use-case.ts` → `prisma-location.repository.ts` → controller → tests de dos empresas), el flujo de "desactivar la penúltima y la última a la vez" paso a paso, y glosario (transacción, bloqueo de fila, índice único compuesto, `mode: 'insensitive'`, `P2002`, paginación, `'default'` del frontend).

### Decisiones que requieren aprobación del responsable
| # | Decisión | Recomendación (opción a) | Alternativas |
|---|---|---|---|
| C-1 | **(ADR-004) Absorbida por ADR-004.** Quitar el índice global `Location_name_key` ya no lo hace una migración de HU-3.1: llega con la copia byte a byte de `1_locations_and_ai_cache` del frontend (ya aplicada en la base real), y los cambios de HU-01 y su test se hacen en el paso 0. Se aprueba junto con ADR-004 (R-1, R-6) | a) Resolver vía ADR-004 | b) Si ADR-004 se rechaza, vuelve la versión anterior de C-1 (`DROP INDEX IF EXISTS` en una migración propia) |
| C-2 | **Mismas reglas de sede en registro y en `locations`** (`name` 2–80, código `[A-Za-z0-9_-]{1,20}`) en `common/domain/location-policy.ts`. Cambia el contrato de HU-01: nombres de 81–100 caracteres pasan a 400 y se admite `_` en el código | a) Unificar | b) Dejar el registro como está (2–100, sin `_`): una sede creada en el registro podría no poder editarse con su mismo nombre |
| C-3 | **Unicidad sin distinguir mayúsculas en la aplicación** (`findFirst` con `mode: 'insensitive'`) + índices únicos compuestos normales (distinguen mayúsculas) como red de seguridad. Riesgo aceptado: dos peticiones **simultáneas** de la misma empresa con "Norte" y "norte" podrían pasar las dos | a) Comprobación en la aplicación | b) Índice sobre `lower(name)`: Prisma no puede describirlo en el schema, `db:check` lo vería como diferencia y habría que mantenerlo a mano · c) Bloquear la fila de la empresa también al crear y editar (elimina el riesgo, más código en el repositorio) |
| C-4 | **Bloqueo al desactivar** actualizando la fila de `Company` (`updatedAt`) dentro de la transacción, con Prisma normal. Efecto secundario: `Company.updatedAt` cambia al desactivar una sede | a) `tx.company.update` | b) `$queryRaw` `SELECT ... FOR UPDATE` (más directo, pero SQL crudo) · c) Transacción `Serializable` con reintento ante el error `P2034` (más difícil de entender) · d) Sin bloqueo (acepta quedarse con 0 sedes en una carrera) |
| C-5 | **Rutas separadas:** `PATCH /locations/:id` (nombre y código) y `PATCH /locations/:id/status` (activar/desactivar); `GET /locations` (ADMIN, todo) y `GET /locations/active` (ADMIN y EMPLOYEE, 3 campos, paginada igual con máximo 100). Cada ruta tiene un solo rol y una sola forma de respuesta, y cada caso de uso hace una cosa | a) Separadas | b) Un solo `PATCH` con `isActive` y un solo `GET` que cambia la respuesta según el rol (como la app Next; menos rutas, más `if` en el código) |
| C-6 | **`meta` al lado de `data`** (`{ success, data, error, meta }`) con la clase `Paginated` y un cambio en el interceptor común. Cierra el pendiente 3 de `memory.md` ("`meta` en listas paginadas"); hay que confirmarlo con el frontend | a) `meta` al lado de `data` | b) `data: { items, meta }` sin tocar `common/` (contradice AGENTS §5) |
| C-7 | **`AuditLog` escrito por el repositorio dentro de la misma transacción** que el cambio, sin puerto nuevo. Acciones `CREATE_LOCATION`, `UPDATE_LOCATION`, `ACTIVATE_LOCATION`, `DEACTIVATE_LOCATION`; `resource = Location:<id>`; old/new solo de lo que cambia; con IP | a) En el repositorio, atómico | b) Puerto `LocationAuditLog` como `AuthAuditLog` de auth (un archivo más y dos escrituras separadas: podría quedar un cambio sin auditar) |
| C-8 | **Cambiar al mismo estado** (desactivar una sede ya inactiva) ⇒ 200 con la sede, sin escribir ni auditar | a) 200 sin cambios | b) 409 "La sede ya está inactiva" |
| C-9 | **Avisos:** (1) cambios en `common/` (`location-policy.ts`, `paginated.ts`, interceptor, `api-envelope.ts`) y en `schema.prisma`: avisar a Yesid (hoy sin HU en curso según `team-progress.md`); (2) compartir el "Resumen para el frontend" con HU-3.2 antes de implementar; (3) crear la guía de estudio de HU-3.1 | a) Sí a los tres | — |

(ADR-004) El conflicto de `20261218120000_add_company_tenancy` con la base compartida lo resuelve ADR-004 (propuesta). Hasta que se apruebe y se verifique la base real (ADR-004 §2.6 punto 6), ninguna migración del backend se aplica en la base compartida.

## 3. Implementación — HU-3.1
- Archivos:
  - Común: `src/common/domain/location-policy.ts`, `src/common/presentation/paginated.ts`, `response-envelope.interceptor.ts` (+spec), `api-envelope.ts` (`ApiPaginatedResponse`).
  - HU-01 (C-2): `src/modules/companies/presentation/dto/register-company.request.dto.ts` (+spec con 2 casos nuevos).
  - Domain: `modules/locations/domain/{location,location-errors,location.repository}.ts`.
  - Application: `require-company-id.ts`, `create-`, `list-`, `list-active-`, `get-`, `update-`, `change-location-status.use-case.ts`; specs `create-location`, `update-location`, `change-location-status`, `list-and-get-location.use-cases`; `location-test-helpers.ts` (repositorio simulado compartido por los specs).
  - Infrastructure: `prisma-location.repository.ts` (+spec).
  - Presentation: `locations.controller.ts`, `dto/location-requests.dto.ts` (+spec), `dto/location-responses.dto.ts`; `locations.module.ts`; `src/app.module.ts` (importa `LocationsModule`).
  - Integración: `test/locations.int-spec.ts`, `test/locations-tenancy.int-spec.ts` (dos empresas).
  - Docs: `docs/guias/HU-3.1-guia-estudio.md`, `memory.md`, progreso de Santiago, `history-log.md`, aviso a Yesid en `team-progress.md`.
- Migraciones: ninguna (ADR-004 paso 0 ya hecho).
- Dependencias añadidas: ninguna.
- Tests: unitarios de los 6 casos de uso, del repositorio (todos los `where` con `companyId`, `mode: 'insensitive'`, bloqueo antes de contar, `P2002`, AuditLog), de los DTO y del interceptor. Integración escrita: CRUD, roles (ADMIN / EMPLOYEE / SUPER_ADMIN / sin token), AuditLog, desactivación simultánea con `Promise.all`, y `locations-tenancy` con dos empresas (lista, 404 idéntico a id inventado, PATCH sin efecto ni AuditLog, mismo nombre y código en A y B, regla de última activa por empresa, EMPLOYEE).
- Verificación (dentro de `backend/`): `npm run test` ✅ 265/265 (32 archivos) · `npm run lint` ✅ · `npm run build` ✅ · `npx prisma validate` ✅ · `npm run test:int` NO ejecutado por el implementador (resetea la BD local y requiere consentimiento escrito): lo ejecuta el orquestador. Swagger `/api/docs` sin revisar a mano.
- memory.md: entrada `feat(HU-3.1)` en Registro de cambios; pendiente 3 (`meta`) tachado.
- Desviaciones del diseño: ninguna de comportamiento. Detalles menores: (1) se añadió `location-test-helpers.ts` (archivo auxiliar de tests no listado en el diseño) para no repetir el repositorio simulado en 4 specs; (2) los cuatro specs de casos de uso de lectura/estado se agruparon así: `list-locations`, `list-active-locations` y `get-location` comparten `list-and-get-location.use-cases.spec.ts`; (3) `requireCompanyId` se usa en todos los casos de uso; (4) `costCenterCodeExists` también compara sin distinguir mayúsculas (igual que el nombre), lo que el diseño no especificaba. Nota: `tsc --noEmit` sobre todo el proyecto muestra 2 errores ya existentes en `auth/infrastructure/prisma-login-attempts.repository.spec.ts` (no tocado; no afectan a `build` ni `lint`).

### Correcciones de la Revisión 1
- Hallazgo 1 (500 con `{ "name": null }` o `{ "costCenterCode": null }` en `PATCH /locations/:id`): en `UpdateLocationRequestDto` se sustituyó `@IsOptional()` por `@ValidateIf((_, v) => v !== undefined)` en `name` y `costCenterCode`; ahora `null` se valida y da 400. Tests: 1 caso nuevo en `location-requests.dto.spec.ts` y PATCH con `name: null` => 400 en `test/locations.int-spec.ts` (sin ejecutar).
- Verificación: `npm run test` ✅ 266/266 · `npm run lint` ✅ · `npm run build` ✅ · test:int ✅ 115/115 (13 archivos, ejecutado por el orquestador el 2026-12-20 con el consentimiento escrito de Santiago).

## 4. Revisión 1

Revisor: backend-revisor · Fecha: 2026-12-20 · Dictamen: **CAMBIOS NECESARIOS**

- Verificación del revisor: test ✅ 265/265 · lint ✅ · build ✅ · prisma validate ✅ · db:check ✅. test:int no ejecutado (requiere consentimiento de Santiago; lo corre el orquestador).
- Criterios 1–16, decisiones 7/8 y C-2..C-8: cumplidos con evidencia en código y tests, salvo el criterio 7 (hallazgo 1). El bloqueo de C-4 es correcto en READ COMMITTED; el int-spec de desactivación simultánea prueba la carrera de verdad.
- Sobreingeniería: ninguna. `location-test-helpers.ts` y `costCenterCodeExists` insensible: desviaciones declaradas y aprobadas por el revisor.

Hallazgos:
1. **[bloqueante]** `src/modules/locations/presentation/dto/location-requests.dto.ts:35-49` — `PATCH /locations/:id` con `{ "name": null }` o `{ "costCenterCode": null }` da 500: `@IsOptional()` también deja pasar `null` y el caso de uso solo descarta `undefined`. Corrección: `@ValidateIf((_, v) => v !== undefined)` en lugar de `@IsOptional()` en esos dos campos, y casos `null` en `location-requests.dto.spec.ts` (y opcionalmente en el int-spec).
2. [menor] Expediente: encabezado `## 3. Implementación` duplicado; anotar la verificación de test:int cuando se ejecute (§3, memory.md, santiago-progress).
3. [menor] `prisma-location.repository.ts:184` — `company.update` daría P2025 si la empresa no existe; el guard ya lo impide. Sin cambio.
4. [nit] `prisma-location.repository.ts:98-101, 128` — se pasan instancias del DTO a Prisma; cubierto al arreglar el hallazgo 1.
5. [nit] DTOs de estado y lista: correctos, sin cambios.

Pendiente fuera de código: revisar Swagger en `/api/docs` a mano.

## 4. Revisión 2

Revisor: backend-revisor · Fecha: 2026-12-20 · Dictamen: **APROBADO**

- Corrección del bloqueante verificada: `@ValidateIf((_, v) => v !== undefined)` en `location-requests.dto.ts:48,56`; `null` ⇒ 400 (spec `:77-84`, int-spec `:154-158`); `undefined` sigue opcional; `{}` sigue dando `LOCATION_UPDATE_EMPTY`. El diff no toca nada fuera de lo pedido.
- Verificación: test ✅ 266/266 · lint ✅ · build ✅. test:int: lo ejecuta el orquestador con el consentimiento de Santiago.
- Hallazgos: ninguno. Sobreingeniería: ninguna.

