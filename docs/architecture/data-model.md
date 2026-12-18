> **Migración y revalidación parcial (2026-12-17):** se contrastó la estructura descrita con `prisma/schema.prisma` en `frontend @ 7ee22d738c54`. El esquema actual no declara `Company`, `Organization` ni `Membership`; el tenant está fijado en código. No se verificó una base de datos desplegada ni el historial completo de migraciones. Consultar [estado actual](../status/current-status.md).

# Modelo de datos actual — Nomiflex

> Verificado al **2026-12-17** (`frontend` @ `53fb943`). Base de datos: **PostgreSQL** (Supabase/Neon). ORM: **Prisma 7.10.1** con `@prisma/adapter-pg` y migración versionada `prisma/migrations/0_init`. Esquema principal: `prisma/schema.prisma`.

## Enums

### Role (cargo laboral del `Employee`)

- `COACH`
- `COACH_PRO`
- `ASEADOR`
- `ASESOR`

### ShiftType

- `AM`
- `PM`
- `PARTIDO`
- `INTERMEDIO`
- `DESCANSO`

### UserRole

- `ADMIN`
- `EMPLOYEE`

### UserStatus

- `PENDING`
- `ACTIVE`
- `INACTIVE`

### PeriodStatus

- `EN_CURSO`
- `CERRADA`
- `PAGADA`

## Relaciones principales

```mermaid
erDiagram
  USER ||--o| EMPLOYEE : has
  EMPLOYEE ||--o{ WORKLOG : has
  LOCATION ||--o{ EMPLOYEE : hosts
  LOCATION ||--o{ WORKLOG : records
  USER ||--o{ PAYROLL_PERIOD : closes

  USER {
    uuid id PK
    string email UK
    string password
    string securityPin
    enum role
    enum status
    uuid employeeId UK
  }

  EMPLOYEE {
    uuid id PK
    string name
    string documentNumber
    enum role
    float baseSalary
    bool isActive
    uuid locationId
  }

  LOCATION {
    uuid id PK
    string name UK
    string costCenterCode
  }

  WORKLOG {
    uuid id PK
    uuid employeeId FK
    uuid locationId FK
    datetime date
    enum shiftType
    string startTime1
    string endTime1
    string startTime2
    string endTime2
    string authorizedBy
    string updatedBy
    float hoursWorked
    bool isHoliday
    bool isClosed
    float totalPayment
  }

  PAYROLL_PERIOD {
    uuid id PK
    string periodCode UK
    int year
    int month
    string periodType
    enum status
    datetime closedAt
    uuid closedById
    string closedByEmail
    datetime reopenedAt
    string reopenedByEmail
    datetime paidAt
    string paidByEmail
    string notes
    float totalAmount
    int shiftsCount
  }

  AUDIT_LOG {
    uuid id PK
    string userId
    string action
    string resource
    json oldValues
    json newValues
    string ipAddress
    datetime createdAt
  }
```

## Detalle por entidad

- **`User`:** `id`, `email` único, `password` (bcrypt), `securityPin` opcional (bcrypt, obligatorio para `ADMIN`: sin PIN no entra), `role` (`ADMIN` | `EMPLOYEE`), `status` (`PENDING` | `ACTIVE` | `INACTIVE`), `mustChangePassword` (desde 2026-12-18: cambio obligatorio tras un reinicio), `employeeId` único opcional (1–0..1 con `Employee`), relación con `PayrollPeriod` como `closedBy`.
- **`Location`:** sedes de Action Fitness Barranquilla con `name` único y `costCenterCode` (`075` Plaza Campestre, `046` CC Viva, `062` Altos Prado, `077` Calle 77). `GET /api/locations` ejecuta `ensureLocationsSeeded()`.
- **`Employee`:** `name`, `documentNumber` (default `"1000000000"`, sin restricción única), `role` (`COACH` | `COACH_PRO` | `ASEADOR` | `ASESOR`), `baseSalary` (`Float`), `isActive`, `locationId` opcional (FK `Location`, `SetNull`).
- **`WorkLog`:** `employeeId` (FK, `Cascade`), `locationId` opcional, `date`, `shiftType`, `startTime1`/`endTime1`, `startTime2`/`endTime2` opcionales, `authorizedBy`, `updatedBy`, `hoursWorked` (`Float`), `isHoliday`, `isExtraDay` (desde 2026-12-18: día fuera de la jornada cubierta por el salario), `isClosed`, `totalPayment` (`Float`, valor bruto del turno; la liquidación no lo usa). Restricción única `@@unique([employeeId, date, startTime1])` e índices `[employeeId, date]` y `[date, locationId]`.
- **`PayrollPeriod`:** `periodCode` único (ej. `"2026-10-Q1"`), `year`, `month`, `periodType` (`String`, `"Q1"`/`"Q2"`), `status`, auditoría de cierre/reapertura/pago (`closedAt`, `closedById`, `closedByEmail`, `reopenedAt`, `reopenedByEmail`, `paidAt`, `paidByEmail`), `notes`, snapshots `totalAmount` y `shiftsCount`, índice `[year, month, periodType]`.
- **`AuditLog`:** `userId` (correo o `"SYSTEM"`, sin FK), `action`, `resource`, `oldValues`/`newValues` (`Json`), `ipAddress`, `createdAt`; índices por `resource` y `userId`.

## Debilidades conocidas (ver `deudas-tecnicas.md`)

- Dinero en `Float` en `Employee.baseSalary`, `WorkLog.totalPayment` y `PayrollPeriod.totalAmount` (E2.4).
- `Employee.documentNumber` no es único y tiene default `"1000000000"`; login por cédula usa `findFirst` (E1.5).
- `PayrollPeriod.periodType` es `String` en vez de enum.
- Horas `"HH:mm"` como `String` sin formato garantizado.
- `AuditLog.userId` guarda correo sin FK.
- `WorkLog.totalPayment` se congela con el salario del momento de creación y no se recalcula si cambia el salario.
- El cierre no persiste el desglose de devengados/deducciones/IBC (E2.5: `PayrollRun`/`PayrollLine`).
- No existe `Organization`/`tenantId`: el modelo es single-tenant (Etapa 5).
- El desglose granular de horas extras (`extraDayHours`, `extraNightHours`, etc.) existe solo en tipos TypeScript y se recalcula al vuelo; no se persiste en PostgreSQL.

## Cambios verificados el 2026-12-18 (`frontend @ 11b1782`)

Migraciones versionadas: `0_init`, `1_locations_and_ai_cache`, `2_worklog_extra_day`, `3_user_must_change_password`, todas aplicadas en la base real (`migrate diff` sin diferencias).

- `Location`: `companyId` (texto, `"default"` para todas), `isActive`, únicos `[companyId, name]` y `[companyId, costCenterCode]`; ya no tiene `name` único global.
- `AiAuditCache`: caché de respuestas de IA (`cacheKey` único, `kind`, `inputHash`, `payload`, `expiresAt`).
- `WorkLog.isExtraDay` y `User.mustChangePassword` (booleanos, `false` por defecto).
