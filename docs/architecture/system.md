> **Migración documental (2026-12-17):** contenido trasladado desde `nomiflex-docs /nomiflex-cerebro-docs/arquitectura.md`. La fecha y referencia de verificación del documento original se conservan como contexto histórico; no considerar sus métricas ni su estado como revalidados contra el HEAD actual. Consultar [estado actual](../status/current-status.md) y reauditar antes de tomar decisiones de implementación.

# Arquitectura del Proyecto — Nomiflex

> Estado verificado al **2026-12-17** sobre `~/Documentos/nomina-action-fitness`, rama `frontend` @ `53fb943` (árbol limpio; `origin/frontend` en el mismo commit).
> Complemento detallado: `docs/ESTADO-ACTUAL.md`, `docs/baseline/2026-12-16-auditoria-baseline.md` y `docs/architecture/componentes.md` del repo de código.

## 1. Visión General y Patrón Arquitectónico

Nomiflex es un monolito full-stack **Next.js 16.5 (App Router)** + **React 19.3** + **TypeScript 6 (strict)**, con **Prisma 7.10** sobre **PostgreSQL** (Supabase/Neon, vía `@prisma/adapter-pg`) y **NextAuth 4** (estrategia JWT de 30 días).

Hoy operación **single-tenant** dedicada a Action Fitness: el gimnasio activo se toma de `CURRENT_TENANT` en `src/lib/tenant.ts` (fijo hasta la Etapa 5, cuando lo reemplace `Organization` + `Membership`). La app se organiza en capas:

- **Presentación (`src/app/` y `src/components/`):** páginas App Router (`/`, `/login`, `/register`, `/dashboard`, `/admin`), layout raíz con script de tema e Inter vía `next/font`, y componentes agrupados por funcionalidad (`shell`, `payslip`, `payroll`, `worklog`, `admin`) más modales y vistas aún sueltas.
- **Seguridad y acceso (`src/proxy.ts` y `src/lib/auth.ts`):** `withAuth` de NextAuth en el borde, redirección por rol, rate limiting en memoria por IP y Provider de credenciales con validación de PIN (bcrypt) para `ADMIN`.
- **API / controladores (`src/app/api/**/route.ts`, 17 route handlers):** validación, reglas de negocio y acceso a Prisma directamente en el handler. No existe todavía capa de servicios/repositorios (E3.1).
- **Dominio y lógica pura (`src/lib/`):**
  - Cálculo: `calculations.ts`, `constants.ts`, `legal-parameters.ts`, `payroll-period-utils.ts`.
  - Fechas/horas: `colombia-time.ts` (zona horaria de negocio), normalización `normalizeTimeString`.
  - Entrada/errores: `validations.ts` (Zod), `enum-guards.ts`, `user-error-message.ts`.
  - Auditoría: `audit.ts` (tabla `AuditLog`).
  - Documentos: `payslip-pdf.ts` y `pdf.ts` (jsPDF + autoTable), `excel.ts` y `multi-sheet-payroll-excel.ts` (xlsx-js-style).
  - Tenant/seed: `tenant.ts`, `seed-locations.ts`.
- **Persistencia (`prisma/schema.prisma` y `src/lib/prisma.ts`):** PostgreSQL con migración versionada `prisma/migrations/0_init`; cliente Prisma 7 generado en `src/generated/prisma` (no editar a mano).

## 2. Estructura de Directorios del Repositorio Principal

```text
nomina-action-fitness/
├── .github/workflows/ci.yml      # CI: npm ci, typecheck, lint, test, migrate deploy y migrate diff
├── prisma/
│   ├── schema.prisma             # User, Location, Employee, WorkLog, PayrollPeriod, AuditLog
│   ├── migrations/0_init/        # Migración inicial versionada (baseline E0.2 / I3 resuelto)
│   ├── seed.ts                   # Poblado inicial
│   ├── reset-demo.ts             # Limpieza de datos demo (protegida por reset-demo-guard.ts)
│   ├── reset-demo-guard.ts
│   └── __tests__/reset-demo-guard.test.ts
├── scripts/                      # backup-db / restore-db en .sh y .ps1 (pg_dump / psql)
├── docs/                         # ESTADO-ACTUAL, baseline, auditoría visual, diseño, arquitectura y archivo histórico
└── src/
    ├── proxy.ts                  # Reemplaza a middleware.ts (convención Next 16) + rate limit
    ├── app/
    │   ├── layout.tsx            # Inter (next/font), script anti-parpadeo de tema
    │   ├── globals.css           # Fuente de verdad del sistema visual (tokens, temas claro/oscuro)
    │   ├── page.tsx              # Landing pública de Nomiflex
    │   ├── login/page.tsx        # Login por correo o cédula + PIN para ADMIN
    │   ├── register/page.tsx     # Solicitud pública de cuenta (estado PENDING)
    │   ├── dashboard/page.tsx    # Portal de colaborador (turnos, desprendible, contraseña)
    │   ├── admin/page.tsx        # Panel gerencial (consolidado, nómina quincenal, solicitudes)
    │   └── api/                  # 17 route handlers (ver §5)
    ├── components/
    │   ├── shell/                # AppShell, PublicHeader, ThemeToggle, NomiflexMark, index.ts
    │   ├── payslip/              # PaySlipModal + subcampos + usePaySlipForm + payslip-calculations
    │   ├── payroll/              # QuincenalPayrollView + useQuincenaPayroll + quincenal-calculations
    │   ├── worklog/              # WorkLogForm + useWorkLogForm + worklog-rules + subcampos
    │   ├── admin/                # EmployeeConsolidatedTable, PayrollPeriodControlBar
    │   ├── *.tsx                 # Modales/vistas aún sin carpeta propia
    │   └── __tests__/            # characterization.test.tsx (+ snapshot) y toast-a11y.test.tsx
    ├── hooks/
    │   ├── useAdminConsolidated.ts
    │   └── useModalA11y.ts       # Diálogo accesible: role, aria-modal, foco atrapado, Escape
    ├── lib/
    │   ├── audit.ts              # logAudit() -> AuditLog
    │   ├── auth.ts               # authOptions NextAuth + seedInitialUsers (ver deuda E1.1)
    │   ├── calculations.ts       # Motor de turnos, recargos, horas extras, IBC/transporte
    │   ├── colombia-time.ts      # todayInColombia() y colombiaYearMonth() (UTC−5)
    │   ├── constants.ts          # Turnos, sedes, festivos (Ley Emiliani/Pascua), constantes 2026
    │   ├── enum-guards.ts        # isRole / isShiftType contra enums de Prisma
    │   ├── legal-parameters.ts   # Parámetros legales por año (SMMLV, auxilio, recargo dominical)
    │   ├── payroll-period-utils.ts
    │   ├── payslip-pdf.ts        # Comprobante de pago individual (cliente, jsPDF)
    │   ├── pdf.ts                # Reporte consolidado de turnos (cliente, jsPDF)
    │   ├── excel.ts              # Reporte Excel formato empresa
    │   ├── multi-sheet-payroll-excel.ts  # Exportación quincenal multihoja
    │   ├── prisma.ts             # Cliente singleton con PrismaPg
    │   ├── seed-locations.ts     # Asegura las 4 sedes de Barranquilla
    │   ├── tenant.ts             # CURRENT_TENANT (Action Fitness) y PLATFORM_NAME (Nomiflex)
    │   ├── user-error-message.ts # errorMessageOf / errorCodeOf / toUserErrorMessage
    │   ├── validations.ts        # EmployeeSchema y WorkLogSchema (Zod)
    │   └── __tests__/            # calculations, excel, legal-parameters, legal-2027, etc.
    ├── types/                    # admin.ts, payroll.ts, next-auth.d.ts
    └── generated/prisma/         # Cliente Prisma generado (no editar)
```

## 3. Patrón de Componentes

Cada carpeta funcional sigue el patrón documentado en `docs/architecture/componentes.md`:

| Pieza | Responsabilidad | Ejemplo |
|---|---|---|
| `*-calculations.ts` / `*-rules.ts` | Funciones puras: dinero, horas y reglas de negocio. Sin React. | `payslip/payslip-calculations.ts`, `worklog/worklog-rules.ts` |
| `use*.ts` | Estado, efectos, peticiones a la API y acciones. | `payroll/useQuincenaPayroll.ts` |
| Subcomponentes | Presentación; reciben estado por props. | `payslip/TransportField.tsx` |
| Orquestador | Une hook y subcomponentes (~100–130 líneas). | `worklog/WorkLogForm.tsx` |
| `index.ts` | Barril con `export *`. | `@/components/payslip` |

Reglas clave: exportaciones con nombre (los archivos de convención de Next y `src/proxy.ts` mantienen `export default`), import desde el barril, utilidades semánticas de Tailwind (`bg-canvas`, `text-ink`, `bg-accent`, `text-money`, `bg-shell`…) y `CURRENT_TENANT` en vez de escribir "Action Fitness" a mano.

## 4. Modelo de Datos Principal (Prisma 7 / PostgreSQL)

- **`User`:** `id`, `email` único, `password` (bcrypt), `securityPin` opcional (bcrypt, para `ADMIN`), `role` (`ADMIN` | `EMPLOYEE`), `status` (`PENDING` | `ACTIVE` | `INACTIVE`), `employeeId` único opcional (1–0..1 con `Employee`), relación con `PayrollPeriod` como `closedBy`.
- **`Location`:** sedes de Action Fitness Barranquilla con `name` único y `costCenterCode` (`075` Plaza Campestre, `046` CC Viva, `062` Altos Prado, `077` Calle 77). `GET /api/locations` ejecuta `ensureLocationsSeeded()`.
- **`Employee`:** `name`, `documentNumber` (default `"1000000000"`, sin restricción única), `role` (`COACH` | `COACH_PRO` | `ASEADOR` | `ASESOR`), `baseSalary` (`Float`), `isActive`, `locationId` opcional (FK `Location`, `SetNull`).
- **`WorkLog`:** `employeeId` (FK, `Cascade`), `locationId` opcional, `date`, `shiftType` (`AM` | `PM` | `PARTIDO` | `INTERMEDIO` | `DESCANSO`), `startTime1`/`endTime1`, `startTime2`/`endTime2` opcionales, `authorizedBy`, `updatedBy`, `hoursWorked` (`Float`), `isHoliday`, `isClosed`, `totalPayment` (`Float`). Restricción única `@@unique([employeeId, date, startTime1])` e índices `[employeeId, date]` y `[date, locationId]`.
- **`PayrollPeriod`:** `periodCode` único (ej. `"2026-10-Q1"`), `year`, `month`, `periodType` (`String`, `"Q1"`/`"Q2"`), `status` (`EN_CURSO` | `CERRADA` | `PAGADA`), auditoría de cierre/reapertura/pago (`closedAt`, `closedById`, `closedByEmail`, `reopenedAt`, `reopenedByEmail`, `paidAt`, `paidByEmail`), `notes`, snapshots `totalAmount` y `shiftsCount`, índice `[year, month, periodType]`.
- **`AuditLog`:** `userId` (correo o `"SYSTEM"`, sin FK), `action`, `resource`, `oldValues`/`newValues` (`Json`), `ipAddress`, `createdAt`; índices por `resource` y `userId`.

**Debilidades conocidas del modelo (ver baseline):** dinero en `Float`; `Employee.documentNumber` no único; `PayrollPeriod.periodType` como `String`; horas como `String` sin formato garantizado; `AuditLog.userId` sin FK; `WorkLog.totalPayment` se congela con el salario del momento de creación.

## 5. API — Route Handlers (17)

| Endpoint | Métodos | Acceso | Propósito |
|---|---|---|---|
| `/api/auth/[...nextauth]` | GET/POST | Público | NextAuth (Credentials), sesión JWT. |
| `/api/auth/change-password` | POST | Sesión | Cambia contraseña validando la actual (mín. 6 caracteres). |
| `/api/register` | POST | Público (rate limit) | Registro público: crea `Employee` + `User` `EMPLOYEE`/`PENDING`, asigna salario por rol (`COACH`/`COACH_PRO`) y sede por defecto. |
| `/api/locations` | GET | Sesión vía proxy | Devuelve sedes (sembrando las 4 oficiales si faltan). |
| `/api/employees` | GET/POST | GET: sesión (empleado solo su perfil); POST: `ADMIN` | Lista/crea empleados; `POST` restringe roles en esta fase. |
| `/api/work-logs` | GET/POST | Sesión | GET: `EMPLOYEE` forzado a su `employeeId`; ADMIN ve todo. POST: Zod `WorkLogSchema`, detecta festivo en servidor, valida reglas/solapes/horas extra, calcula y persiste. |
| `/api/work-logs/[id]` | PUT/DELETE | PUT: solo `ADMIN`; DELETE: `ADMIN` o dueño | Bloqueo 403 si la quincena está `CERRADA`/`PAGADA`; PUT recalcula (no usa Zod ni todas las validaciones del POST: deuda C4/E2.3); ambos auditan. |
| `/api/export` | GET | Sesión | Exporta turnos a Excel (`.xlsx`); para `EMPLOYEE` ignora `employeeId` externo y exporta solo lo propio. |
| `/api/admin/consolidated` | GET | `ADMIN` | Consolidado mensual/quincenal por año, mes, sede, rol y período. |
| `/api/admin/pending-users` | GET | `ADMIN` | Lista usuarios `PENDING` con su `Employee`. |
| `/api/admin/approve-user` | POST | `ADMIN` | Pasa `User` a `ACTIVE` y asegura `baseSalary` (transacción). |
| `/api/admin/employees/[id]` | GET/PATCH | `ADMIN` | Perfil 360 + métricas; PATCH edita empleado/usuario, activa/desactiva, o `resetPassword` (deja contraseña = cédula). |
| `/api/admin/close-period` | GET/POST | `ADMIN` | GET estado de la quincena; POST acciones `CLOSE` (default), `REOPEN`, `PAY` (marcado como pagada). |
| `/api/payroll-periods/[id]/pay` | POST | `ADMIN` | Marca `PAGADA` una quincena `CERRADA` (camino duplicado de pago: deuda I1/E2.6). |
| `/api/admin/bulk-import-employees` | POST | `ADMIN` | Importación masiva desde Excel (crea empleados y usuarios). |
| `/api/admin/download-employee-template` | GET | `ADMIN` | Descarga plantilla Excel de ejemplo. |
| `/api/admin/export-quincena-excel` | GET | `ADMIN` | Genera Excel multihoja de la quincena. |

*Validación:* `POST /api/work-logs` usa `WorkLogSchema` (Zod); `NewEmployeeModal`/formulario de turno usan los mismos esquemas en cliente. El resto de endpoints hace validaciones manuales y `enum-guards` (`isRole`/`isShiftType`). Extender Zod a todos los inputs es la deuda E3.2.

## 6. Seguridad, Sesión y Ciclo de Quincenas

1. **Rutas y sesión (`src/proxy.ts`):**
   - Públicas: `/` (landing), `/login`, `/register`, `/api/auth/*`, `/api/register`. Si hay sesión en `/`, `/login` o `/register`, redirige a `/admin` (ADMIN) o `/dashboard` (resto).
   - `/admin` exige rol `ADMIN`; un `EMPLOYEE` es redirigido a `/login?error=AccessDenied`. El resto exige token válido.
   - Rate limit en memoria (`Map`) por IP: 5 intentos/minuto en `POST` a `/api/register` y `/api/auth/*` (responde 429 con `Retry-After`); no se comparte entre instancias serverless (deuda I4).
2. **Login (`src/lib/auth.ts`):**
   - Identificador con `@` busca por `email`; sin `@` busca `Employee.documentNumber` y usa su `User`.
   - Rechaza `PENDING` ("en revisión por la Gerencia") e `INACTIVE` o `Employee.isActive = false`.
   - `ADMIN` exige `pin`; si el admin no tiene `securityPin`, se inicializa a `"2828"` hasheado (deuda crítica E1.1).
   - Si `prisma.user.count() === 0`, ejecuta `seedInitialUsers()` con credenciales demo predecibles (deuda crítica E1.1).
   - JWT de 30 días: el callback `jwt` no revalida rol/estado contra la base (deuda C2 / E1.2).
3. **Aislamiento por rol:** `EMPLOYEE` solo ve/crea/exporta/elimina sus propios turnos (el backend ignora `employeeId` externo); solo `ADMIN` crea/edita empleados, aprueba usuarios y hace `PUT` en turnos. `DELETE` de turno propio por `EMPLOYEE` sigue permitido en quincena `EN_CURSO` (duda abierta).
4. **Ciclo de vida de la quincena (`Q1`: días 1–15, `Q2`: días 16–fin de mes):**
   - `EN_CURSO` → `CERRADA` (cierre por ADMIN; marca `WorkLog.isClosed = true` y guarda snapshot `totalAmount`/`shiftsCount`). Toda modificación/borrado/creación de turnos en una quincena `CERRADA` o `PAGADA` responde HTTP `403` (`isPeriodClosedForDate()`).
   - `CERRADA` → `EN_CURSO` (reapertura controlada solo por `ADMIN`; guarda `reopenedAt`/`reopenedByEmail`, limpia `isClosed`).
   - `CERRADA` → `PAGADA` (estado final e inmutable; no se puede reabrir; devuelve 400).
   - El cierre/reapertura/pago **no es transaccional ni está auditado en `AuditLog`** (deuda I1/E2.6).
5. **Auditoría (`logAudit`):** registra `UPDATE_EMPLOYEE`, `UPDATE_WORKLOG`, `DELETE_WORKLOG` y otras acciones con `oldValues`/`newValues` e IP. Los cierres/reaperturas/pagos aún no llaman a `logAudit`.

## 7. Cálculo, Tiempo y Documentos

- **Parámetros legales por año (`src/lib/legal-parameters.ts`):** única fuente de SMMLV, auxilio de transporte, tope (2 SMMLV) y recargo dominical/festivo.
  - 2026: SMMLV `$1.750.905`, auxilio `$249.095`, tope `$3.501.810`.
  - 2027: SMMLV `$1.927.746`, auxilio `$294.254`, tope `$3.855.492` (acuerdo tripartito 15-12-2026).
  - Recargo dominical/festivo: `1.90x` hasta el 2027-06-30 y `2.00x` desde el 2027-07-01 (Ley 2466/2025 art. 14). Se conserva `1.90x` antes de 2026-07 para no alterar lo ya liquidado.
  - `constants.ts` mantiene `SMMLV_2026`, `PAYROLL_CONSTANTS` y helpers de compatibilidad (`getBaseSalaryByRole`, `EXACT_SHIFTS`, festivos dinámicos `getColombianHolidays(year)`, reglas de PARTIDO y horario de fin de semana/festivo).
- **Motor (`src/lib/calculations.ts`):** valor hora = `baseSalary / 210` redondeado a 4 decimales; jornada nocturna 19:00–06:00 con recargo 35%; extras solo a partir del minuto 481 (máx. legal 2h/día); festivos y dominicales; IBC mínimo legal proporcional; auxilio de transporte; desglose por turno (`calculateShiftWithTimes`, `calculateShiftHours`, `calculateDetailedShiftHours`, `calculateTransportAllowance`, etc.).
- **Zona horaria:** fechas de turnos y rangos de quincena en **UTC** (`Date.UTC`). Para "hoy", año legal en curso y valores por defecto de UI/exportación se usa `colombia-time.ts` (UTC−5 fijo), porque `toISOString()` adelantaba el día desde las 19:00 hora local (E2.7).
- **Liquidaciones UI (separadas a propósito hasta decidir E2.2):**
  - `computeSettlement` en `components/payslip/payslip-calculations.ts` (desprendible): básico + recargo nocturno + dominical/festivo + incapacidad, con mínimo legal; días de transporte editables. Calcula `shiftMetrics.otPay` (horas extra) pero **no lo suma al devengado** salvo ajuste manual del recargo.
  - `computePayrollRows` en `components/payroll/quincenal-calculations.ts` (tabla quincenal): básico + pago total de turnos + `calculateTransportAllowance` por 15 días. Suma el valor completo de las horas de turno al básico, por lo que **para salario fijo las horas ordinarias se pagan dos veces**.
  - Medición 2026-12-17 (coach con SMMLV 2026, 5 turnos en la quincena 1 de diciembre): tabla `$1.318.609` vs. desprendible `$1.070.720` (+23 % en la tabla). Ambas siguen aisladas y probadas hasta que gerencia/asesor definan la fórmula oficial (modelo recomendado en `docs/ESTADO-ACTUAL.md`: base del desprendible + sumar horas extra; confirmar si el dominical para salario fijo es 1.90x completo o solo recargo 0.90).
- **Documentos:** PDF del desprendible (`payslip-pdf.ts`, cliente) y reporte consolidado (`pdf.ts`, cliente); Excel de turnos (`excel.ts`) y Excel quincenal multihoja (`multi-sheet-payroll-excel.ts`). `tsconfig`/Next no requieren servicios externos de generación.

## 8. Pruebas, Calidad y CI

- **Vitest 5.1.2:** 14 archivos / 113 tests pasando (2026-12-17). Incluye:
  - `src/lib/__tests__/`: `calculations` (29), `legal-parameters`, `legal-2027`, `colombia-time`, `enum-guards`, `user-error-message`, `excel`.
  - `src/components/**/__tests__/`: `payslip`, `payroll`, `worklog`.
  - `src/app/api/work-logs/__tests__/route.test.ts` (POST, 5 casos).
  - `src/components/__tests__/`: `characterization.test.tsx` (+ snapshot de `PaySlipModal`, `QuincenalPayrollView`, `WorkLogForm` con fecha congelada) y `toast-a11y.test.tsx`.
  - `prisma/__tests__/reset-demo-guard.test.ts` (5).
- **Snapshots de caracterización:** cualquier cambio de cálculo o estilo en los tres componentes romperá el snapshot; si es intencional, revisar el diff y regenerar con `npx vitest run -u src/components/__tests__`.
- **Otros comandos:** `npm run typecheck` (0 errores), `npm run lint` (0 errores, 22 warnings al 2026-12-17), `npm run build`.
- **CI (`.github/workflows/ci.yml`):** en push a `main`/`develop`/`frontend` y PR: `npm ci`, typecheck, lint, test, `npx prisma migrate deploy` contra Postgres 17 de servicio y `prisma migrate diff --source-config-datasource --to-schema ... --exit-code`. Usa Node 24.
- **Migraciones:** siempre `prisma migrate dev/deploy`; nunca `db push` (el CI compara migraciones vs `schema.prisma`).
