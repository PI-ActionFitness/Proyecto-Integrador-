> **Migración documental (2026-12-17):** contenido trasladado desde `nomiflex-docs /nomiflex-cerebro-docs/referencia-api.md`. La fecha y referencia de verificación del documento original se conservan como contexto histórico; no considerar sus métricas ni su estado como revalidados contra el HEAD actual. Consultar [estado actual](../status/current-status.md) y reauditar antes de tomar decisiones de implementación.

# Referencia de API — Nomiflex

> **Revalidación estática:** `frontend @ 7ee22d738c54f893a917084c4e34b5bd20808ca1` (2026-12-17). Se inspeccionaron los 17 Route Handlers. No se ejecutaron pruebas HTTP ni se verificó el entorno desplegado. El detalle histórico heredado se conserva y los hallazgos actuales están en [auditoría API y seguridad](../audits/backend/2026-12-17-api-security-review.md).

## Convenciones

- Sin sesión: normalmente `401`.
- Sesión sin el rol requerido: normalmente `403`.
- Cuerpo inválido: normalmente `400`.
- Recurso inexistente: normalmente `404`.
- Error interno: normalmente `500` (evitar exponer mensajes de Prisma; usar `toUserErrorMessage`).
- Los errores usan `{ "error": "mensaje" }`.
- Los archivos exportados usan encabezados de descarga HTTP.

## Resumen de endpoints

| Endpoint | Métodos | Acceso | Propósito |
|---|---|---|---|
| `/api/auth/[...nextauth]` | GET/POST | Público | NextAuth Credentials; sesión JWT de 12 h revalidada contra la base cada 5 min (desde 2026-12-18). |
| `/api/auth/change-password` | POST | Sesión | Cambia contraseña validando la actual (Zod; mín. 8 caracteres; distinta de la actual) y quita `mustChangePassword`. |
| `/api/register` | POST | Público (rate limit) | Registro público: crea `Employee` + `User` `EMPLOYEE`/`PENDING` en transacción; asigna salario por rol (`COACH`/`COACH_PRO`) y sede por defecto. |
| `/api/locations` | GET | Sesión (vía `src/proxy.ts`; el handler no revalida) | Lista sedes; ejecuta `ensureLocationsSeeded()` para sembrar las sedes oficiales. Defensa en profundidad pendiente. |
| `/api/employees` | GET/POST | GET: sesión (empleado solo su perfil); POST: `ADMIN` | Lista/crea empleados; `POST` restringe roles en esta fase. |
| `/api/work-logs` | GET/POST | Sesión | GET: `EMPLOYEE` forzado a su `employeeId`; ADMIN ve todo (sin paginar). POST: Zod `WorkLogSchema`, festivo en servidor, valida reglas/solapes/horas extra, calcula y persiste. |
| `/api/work-logs/[id]` | PUT/DELETE | PUT: solo `ADMIN`; DELETE: `ADMIN` o dueño | Bloqueo `403` si la quincena está `CERRADA`/`PAGADA`; PUT con Zod y las mismas reglas que el POST (`isExtraDay`, `authorizedNovedad`); ambos auditan. |
| `/api/export` | GET | Sesión | Exporta turnos a Excel (`.xlsx`); para `EMPLOYEE` ignora `employeeId` externo y exporta solo lo propio. |
| `/api/admin/consolidated` | GET | `ADMIN` | Consolidado mensual/quincenal; filtros `year`, `month`, `period=ALL\|Q1\|Q2`, `locationId`, `role`. Devuelve empleados, métricas y turnos; métricas recalculadas desde turnos. |
| `/api/admin/pending-users` | GET | `ADMIN` | Lista usuarios `PENDING` con su `Employee`. |
| `/api/admin/approve-user` | POST | `ADMIN` | Pasa `User` a `ACTIVE` y asegura `baseSalary` (transacción); puede actualizar salario. |
| `/api/admin/employees/[id]` | GET/PATCH | `ADMIN` | Perfil 360 + métricas; PATCH edita empleado/usuario, activa/desactiva o `resetPassword` (cédula como temporal + `mustChangePassword`; solo el usuario vinculado; audita `RESET_PASSWORD`). |
| `/api/admin/close-period` | GET/POST | `ADMIN` | GET estado/métricas de la quincena; POST acciones `CLOSE` (default), `REOPEN`, `PAY`. |
| `/api/payroll-periods/[id]/pay` | POST | `ADMIN` | Marca `PAGADA` una quincena `CERRADA` (camino duplicado de pago: I1/E2.6). |
| `/api/admin/bulk-import-employees` | POST | `ADMIN` | Importación masiva desde Excel: recibe archivo compatible, procesa primera hoja, crea/actualiza empleados y usuarios por fila y devuelve resumen de éxitos/errores. |
| `/api/admin/download-employee-template` | GET | `ADMIN` | Descarga plantilla Excel de ejemplo. |
| `/api/admin/export-quincena-excel` | GET | `ADMIN` | Genera Excel multihoja de la quincena (resumen y detalle). |

## Autenticación y registro

### NextAuth (`/api/auth/[...nextauth]`)

- Proveedor de credenciales.
- Identificador: correo (`@` → `email`) o cédula (`Employee.documentNumber` → su `User`).
- `ADMIN` exige PIN adicional (`securityPin` con bcrypt).
- Estrategia JWT de ~30 días; hoy el callback `jwt` no revalida estado/rol (C2/E1.2).
- Si `prisma.user.count() === 0` autosiembra usuarios demo (E1.1).

### Cambio de contraseña (`POST /api/auth/change-password`)

Usuario autenticado; valida contraseña actual y reemplaza el hash (mín. 6 caracteres).

### Registro (`POST /api/register`)

Público con rate limit (5/min por IP). Crea `Employee` y `User` `PENDING` en transacción; roles públicos permitidos `COACH` y `COACH_PRO`; asigna salario por rol y sede por defecto.

## Empleados y sedes

- `GET /api/employees`: autenticado; empleado recibe su propio perfil, admin lista empleados.
- `POST /api/employees`: restringido según autorización de la ruta (`ADMIN`); roles permitidos `COACH`/`COACH_PRO`.
- `GET /api/admin/employees/[id]`: solo `ADMIN`; perfil 360 + métricas.
- `PATCH /api/admin/employees/[id]`: solo `ADMIN`; edita datos laborales/usuario, activa/desactiva, `resetPassword`; audita con `logAudit()`.
- `GET /api/locations`: autenticado; lista sedes y siembra las 4 oficiales si faltan (`ensureLocationsSeeded()` escribe en cada GET; E3.3).
- `POST /api/admin/bulk-import-employees`: solo `ADMIN`; importación masiva Excel.
- `GET /api/admin/download-employee-template`: solo `ADMIN`; plantilla Excel.

## Turnos

### `GET /api/work-logs`

Autenticado. `EMPLOYEE` queda limitado a su propio `employeeId` (ignora parámetros externos); `ADMIN` consulta todo sin paginación (E3.3).

### `POST /api/work-logs`

- Valida con Zod `WorkLogSchema` (`src/lib/validations.ts`).
- Fuerza el empleado de sesión para `EMPLOYEE`.
- Verifica período cerrado/pagado (`403`).
- Detecta solapamientos, jornada excesiva, máximo 2 h extras y regla de turno partido.
- Detecta domingos/festivos en servidor (incluida hora que cruza a festivo).
- Calcula horas y pago al crear.

### `PUT /api/work-logs/[id]`

Solo `ADMIN`. Permite cambiar turno en período abierto. Pendiente: no usa Zod ni replica todas las validaciones del POST y llama `calculateShiftWithTimes` con `isNextDayHoliday = false` fijo (C4/E2.3). Audita.

### `DELETE /api/work-logs/[id]`

Permite eliminar al propietario `EMPLOYEE` en período abierto y a `ADMIN`. Ambos rechazan con `403` períodos cerrados/pagados. Audita.

## Quincenas

### `GET /api/admin/close-period`

Solo `ADMIN`. Consulta estado de la quincena y métricas generales.

### `POST /api/admin/close-period`

Solo `ADMIN`. Acciones:

- `CLOSE` (default): crea/actualiza el período `CERRADA`, marca `isClosed = true` y guarda snapshot `totalAmount`/`shiftsCount`.
- `REOPEN`: requiere estado `CERRADA`; regresa a `EN_CURSO`, guarda `reopenedAt`/`reopenedByEmail` y desbloquea turnos.
- `PAY`: requiere estado `CERRADA`; cambia a `PAGADA` (estado final inmutable; no se reabre, devuelve `400`).

No transaccional ni auditado en `AuditLog` (I1/E2.6).

### `POST /api/payroll-periods/[id]/pay`

Solo `ADMIN`. Variante adicional/duplicada de transición a `PAGADA` de una quincena `CERRADA` (I1/E2.6).

## Consolidado y exportaciones

- `GET /api/admin/consolidated`: solo `ADMIN`. Filtros `year`, `month`, `period=ALL|Q1|Q2`, `locationId`, `role`; devuelve empleados, métricas agregadas y turnos; métricas recalculadas desde turnos.
- `GET /api/export`: sesión; exporta planilla de turnos a Excel (`.xlsx`); `EMPLOYEE` solo lo propio.
- `GET /api/admin/export-quincena-excel`: solo `ADMIN`; libro Excel quincenal multihoja (resumen y detalle).

## Revalidación contra frontend @ 7ee22d7 (2026-12-17)

- Se confirma que existen 17 Route Handlers y que las rutas administrativas inspeccionadas validan sesión y rol `ADMIN` dentro del handler.
- `GET /api/locations` no consulta sesión dentro de su Route Handler, pero actualmente queda detrás del matcher general de `src/proxy.ts`, que exige token para rutas no públicas. No debe describirse como endpoint público; se recomienda añadir defensa en profundidad.
- `src/lib/auth.ts` contiene seed automático con credenciales demo conocidas y fallback de PIN `2828`. Además, el seed del ADMIN no fija `status: ACTIVE`, mientras el esquema define `PENDING` por defecto y el login bloquea `PENDING`. Revisar SEC-01.
- La importación masiva crea usuarios nuevos `ACTIVE` con contraseña igual a la cédula; el restablecimiento administrativo vuelve a usar la cédula. Revisar SEC-02.
- El JWT copia rol/estado de sesión al iniciar, pero no revalida contra la base en cada petición; duración máxima 30 días. Revisar SEC-03.
- El rate limit es un `Map` local por instancia. Revisar SEC-04.
- El cierre/pago actualiza período y turnos en operaciones separadas y hay dos rutas de pago. Revisar SEC-05.
- El PUT de turnos no replica todas las validaciones del POST y fuerza `isNextDayHoliday = false`. Revisar SEC-06.

Consulta la [auditoría API y seguridad](../audits/backend/2026-12-17-api-security-review.md) para evidencia, impacto y acciones recomendadas.

## Notas de seguridad

- Las rutas administrativas revalidan sesión y rol en el Route Handler; el proxy no sustituye la autorización del endpoint.
- Las operaciones sensibles usan la sesión server-side y nunca confían en `employeeId`, `role` o estado de período enviados por el cliente.
- La autorización actual no incluye multitenancy (single-tenant Action Fitness).
- Extender Zod a todos los inputs y crear servicios/repositorios + `requireSession`/`requireRole` son deudas E3.1/E3.2.

## Cambios verificados el 2026-12-18 (`frontend @ 11b1782`)

- `GET/POST /api/locations` y `PATCH/DELETE /api/locations/[id]`: CRUD de sedes (HU-3.1). El GET valida sesión; reglas: nombre y código únicos, 409 al borrar una sede con empleados o turnos, no se desactiva ni borra la última sede activa.
- `POST/PUT /api/work-logs`: aceptan `isExtraDay`. Los errores de validación devuelven el primer mensaje legible (antes, con Zod 4, se devolvía el JSON del error).
- `GET /api/admin/consolidated`: cada turno incluye `supplementaryPayment` y cada empleado `metrics.supplementary` (lo que se paga encima del salario, de `src/lib/payroll`).
- `GET /api/admin/export-quincena-excel`: resumen y hoja por empleado calculados con `settlePeriod`; columna nueva de auxilio de movilidad; el detalle diario muestra el valor bruto del turno, rotulado como tal.
- `POST /api/ai/audit-period` y `POST /api/ai/explain-payslip`: integrados desde `develop`. Sin claves de proveedor usan respuestas simuladas, marcadas en la interfaz. La explicación usa `settlePeriod`.
- **Bloqueo por contraseña temporal:** con `mustChangePassword`, toda API salvo `/api/auth/*` responde 403 (`src/proxy.ts`, `src/lib/password-gate.ts`).
