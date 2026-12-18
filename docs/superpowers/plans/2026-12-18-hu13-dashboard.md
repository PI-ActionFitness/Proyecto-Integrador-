# HU-13 Dashboard — Resumen único y estados de error · Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que todos los números del dashboard `/admin` salgan de un único módulo puro basado en el motor de nómina, que respeten los filtros de sede y periodo, y que los errores se vean como errores.

**Architecture:** `src/lib/dashboard/summary.ts` (puro, sin React) recibe las filas de `/api/admin/consolidated` y los filtros, y devuelve tarjetas + serie por sede + serie diaria. La API pasa a calcular horas con `computeShiftPay` y valida sus parámetros con Zod. El hook y `ExecutiveAnalyticsDashboard` solo consumen el resumen.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, Zod 4, Vitest + Testing Library, Recharts, Tailwind 4 con utilidades semánticas.

**Spec:** `docs/superpowers/specs/2026-12-18-hu13-dashboard-design.md`

## Global Constraints

- No reemplazar la paleta de `src/app/globals.css`; usar utilidades semánticas (`bg-surface`, `text-ink`, `text-alert`, `border-line`…).
- Exports con nombre; nada de `default` en archivos nuevos.
- Zod 4: errores en `.issues`, mensaje con `firstZodMessage` de `src/lib/worklog-rules.ts`.
- Comentarios de una línea, máximo dos.
- Básico: solo empleados activos, `defaultBasic(baseSalary, kind)` de `@/lib/payroll`.
- Con filtro de sede: básico por sede de contrato (`employee.locationId`); suplementario por sede del turno (`log.locationId`).
- Turnos sin sede: grupo `"Sin sede"`.
- Suplementario total = suma por empleado de `computePeriodSupplements(...).supplementary` (redondeo una vez por empleado).
- "Horas festivas" = horas ordinarias en domingo/festivo (`holidayHours` del motor); las extras festivas cuentan solo en "horas extra" (sin doble conteo).
- No tocar el `next dev` del usuario en el puerto 3000.

## Review Focus

- Empleado inactivo con turnos en el periodo: su suplementario cuenta, su básico no.
- Filtro de sede con un empleado visitante (contrato en otra sede): suplementario sí, básico no.
- Turno `DESCANSO`: no cuenta como "con turnos" ni en series.
- Periodo sin turnos: series vacías (`[]`), sin días ni sedes inventadas; la UI muestra mensaje.
- API devuelve 500 o falla la red: la tabla muestra error con "Reintentar", no "No hay empleados".

---

### Task 1: Módulo `summarizeDashboard`

**Files:**
- Create: `src/lib/dashboard/summary.ts`, `src/lib/dashboard/index.ts` (`export * from "./summary"`)
- Modify: `src/types/admin.ts` (añadir `isExtraDay?: boolean | null` al tipo de `workLogs`)
- Test: `src/lib/dashboard/__tests__/summary.test.ts`

**Interfaces:**
- Consumes: `computeShiftPay`, `computePeriodSupplements`, `defaultBasic`, `PayrollPeriodKind` de `@/lib/payroll`; `EmployeeMetric` de `@/types/admin`.
- Produces:
```ts
export interface DashboardFilters { periodKind: PayrollPeriodKind; locationId: string | null }
export interface LocationPoint { locationId: string | null; name: string; supplementary: number; hours: number; shifts: number }
export interface DayPoint { day: number; label: string; overtimeHours: number; nightHours: number; supplementary: number }
export interface DashboardSummary {
  basic: number; supplementary: number; estimatedPayroll: number;
  activeEmployees: number; employeesWithShifts: number;
  hoursWorked: number; overtimeHours: number; holidayHours: number; nightHours: number;
  byLocation: LocationPoint[]; byDay: DayPoint[];
}
export const NO_LOCATION_LABEL = "Sin sede";
export function summarizeDashboard(rows: EmployeeMetric[], filters: DashboardFilters): DashboardSummary
```

- [ ] **Step 1: Tests que fallan.** Fixture: coach `baseSalary 1_750_905`, sede A; turnos AM normales y uno de 10 h (ej. 06:00–16:00) para generar extra.
  - `counts basic only for active employees` — inactivo con turnos: `basic` no lo incluye, `supplementary` sí.
  - `halves basic for a quincena` — `basic === defaultBasic(1_750_905, "QUINCENA")`.
  - `location filter: basic by contract site, supplementary by shift site` — visitante de sede B con turno en A, filtro A: básico excluido, suplementario incluido.
  - `supplementary matches computePeriodSupplements per employee` — igual a la suma de `computePeriodSupplements(...).supplementary`.
  - `estimatedPayroll = basic + supplementary`.
  - `employeesWithShifts ignores DESCANSO and empty rows`.
  - `overtime from the engine` — el turno de 10 h aporta `overtimeHours` igual a `computeShiftPay(...).overtimeHours` (redondeo a 2 decimales).
  - `groups shifts without site as "Sin sede"` — `byLocation` contiene `{ locationId: null, name: "Sin sede" }`.
  - `byDay sorted by day with "Día 05" labels`.
  - `empty input yields zeros and empty series` — `byLocation` y `byDay` son `[]`.
- [ ] **Step 2:** `npx vitest run src/lib/dashboard` → FAIL (módulo no existe).
- [ ] **Step 3:** Implementar. Horas redondeadas a 2 decimales al final; dinero de las series redondeado por punto al final. `byLocation` ordenado por `supplementary` descendente; solo sedes con turnos.
- [ ] **Step 4:** `npx vitest run src/lib/dashboard` → PASS.
- [ ] **Step 5:** Commit `feat(dashboard): single summary module for admin KPIs and chart series`.

### Task 2: API consolidada con motor y validación

**Files:**
- Modify: `src/app/api/admin/consolidated/route.ts`
- Test: `src/app/api/admin/consolidated/__tests__/route.test.ts` (crear; mismo patrón de mocks que `employees-shift-status/__tests__/route.test.ts`)

**Interfaces:**
- Produces: mismo contrato JSON; `metrics.totalOvertimeHours`, `metrics.totalHolidayHours` y nuevo `metrics.totalNightHours` calculados con `computePeriodSupplements`; `workLogs[].supplementaryPayment` igual que hoy.

- [ ] **Step 1: Tests que fallan:**
  - `rejects non-admin with 403`.
  - `returns 400 for month=13` y `returns 400 for year=abc` con `{ error: string }`.
  - `computes overtime hours with the payroll engine` — turno de 10 h: `metrics.totalOvertimeHours === round2(computeShiftPay(...).overtimeHours)`.
  - `holiday hours exclude holiday overtime` — festivo de 10 h: `totalHolidayHours` = horas ordinarias festivas del motor.
- [ ] **Step 2:** `npx vitest run src/app/api/admin/consolidated` → FAIL.
- [ ] **Step 3:** Esquema Zod `ConsolidatedQuerySchema` (en el mismo archivo, no exportado): `year` int 2020–2100, `month` int 1–12, `period` enum `ALL|Q1|Q2`, `locationId`/`role` opcionales; defaults a la fecha actual. Sustituir `calculateDetailedShiftHours` por `computePeriodSupplements(emp.baseSalary, logs)`.
- [ ] **Step 4:** Test → PASS; `npx vitest run` completo sin regresiones.
- [ ] **Step 5:** Commit `fix(api): consolidated hours from payroll engine and validated query`.

### Task 3: Hook y vistas consumen el resumen; estados de error

**Files:**
- Modify: `src/hooks/useAdminConsolidated.ts`, `src/app/admin/page.tsx`, `src/components/admin/EmployeeConsolidatedTable.tsx`, `src/components/ExecutiveAnalyticsDashboard.tsx`
- Test: `src/components/admin/__tests__/EmployeeConsolidatedTable.test.tsx`, `src/components/__tests__/ExecutiveAnalyticsDashboard.test.tsx` (crear)

**Interfaces:**
- Consumes: `summarizeDashboard`, `DashboardSummary` (Task 1).
- Produces: el hook expone `summary: DashboardSummary`, `error: string | null` y `retry(): void`; deja de exponer `totalNominaMes`, `totalHorasMes`, `totalHorasExtrasMes`, `totalHorasFestivasMes`, `totalBasicoEstimado`, `totalNominaEstimada`, `activeEmployeesCount`. `EmployeeConsolidatedTable` recibe `error` y `onRetry`, y `summary` en lugar de los cuatro totales. `ExecutiveAnalyticsDashboard` recibe `summary` en lugar de `data`/`locations`/`selectedPeriod`.

- [ ] **Step 1: Tests que fallan:**
  - Tabla: `shows error with retry instead of empty message` — con `error="Error al consultar…"`: aparece el texto y un botón "Reintentar" que llama `onRetry`; no aparece "No hay empleados".
  - Gráficas: `shows empty message when there are no shifts` — `summary` con series vacías: texto "No hay turnos en este periodo" y ningún "Plaza Campestre"/"Sede Viva".
- [ ] **Step 2:** `npx vitest run src/components` → FAIL.
- [ ] **Step 3:** Hook: comprobar `res.ok`; en error guardar mensaje de `json.error` o `toUserErrorMessage`, dejar `data` como estaba; `retry` llama `fetchConsolidatedData`. Resumen con `summarizeDashboard(displayData, { periodKind: selectedPeriod === "ALL" ? "MES" : "QUINCENA", locationId: selectedLocationId === "ALL" ? null : selectedLocationId })`. Página: tarjeta "con turnos" usa `summary.employeesWithShifts`. Gráficas: quitar cálculos propios y `splitDayAndNightMinutes`; error/vacío con utilidades semánticas (`text-alert`, `bg-surface`).
- [ ] **Step 4:** Tests → PASS; `npx vitest run`, `npx tsc --noEmit`, `npm run lint` sin errores nuevos.
- [ ] **Step 5:** Commit `fix(admin): dashboard uses single summary, shows errors and real empty states`.

### Task 4: Verificación y cierre

**Files:**
- Modify: `docs/ESTADO-ACTUAL.md`, `docs/product/PRODUCT_BACKLOG.md` (HU-13), `docs/engineering/decisions.md` (regla básico por sede de contrato; festivas sin extras)

- [ ] **Step 1:** `npm run build` → OK.
- [ ] **Step 2:** E2E en el worktree del scratchpad (puerto 3100, `next dev --webpack`, Postgres Docker `hu32-pg`): filtrar una sede y una quincena; cuadrar a mano básico y suplementario de la tarjeta contra las columnas Básico y Suplementario de la tabla quincenal y del Excel del mismo filtro (la tarjeta no incluye transporte ni movilidad). Apagar la API (parar el contenedor) y ver el estado de error con "Reintentar".
- [ ] **Step 3:** Actualizar docs y añadir al backlog: filtros en URL, selector de periodo único con la pestaña quincenal.
- [ ] **Step 4:** Commit `docs: HU-13 dashboard summary and rules`; comentar en la tarjeta Trello HU-13 y crear las dos tarjetas de backlog.
