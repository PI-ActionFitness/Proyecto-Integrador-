> **Migración documental (2026-12-17):** contenido trasladado desde `nomiflex-docs /nomiflex-cerebro-docs/estrategia-pruebas.md`. La fecha y referencia de verificación del documento original se conservan como contexto histórico; no considerar sus métricas ni su estado como revalidados contra el HEAD actual. Consultar [estado actual](../status/current-status.md) y reauditar antes de tomar decisiones de implementación.

# Estrategia de pruebas y QA — Nomiflex

> Verificado al **2026-12-17** sobre `nomina-action-fitness` (rama `frontend` @ `53fb943`, árbol limpio).

## Suite actual

Vitest `^5.1.2` (`environment: "node"`, `vitest.config.mts`). **14 archivos / 113 tests pasando**:

- `src/lib/__tests__/`:
  - `calculations.test.ts` (29 tests: valor hora, recargo nocturno, festivo, auxilio, segmentación diurna/nocturna, horas extras, IBC, etc.).
  - `legal-parameters.test.ts` y `legal-2027.test.ts` (SMMLV/auxilio 2026–2027 y recargo dominical 2.00x desde 2027-07-01).
  - `colombia-time.test.ts` (día/mes/año en Colombia, UTC−5).
  - `enum-guards.test.ts` (`isRole`/`isShiftType`).
  - `user-error-message.test.ts` (`errorMessageOf`/`errorCodeOf`/`toUserErrorMessage`).
  - `excel.test.ts` (exportación Excel básica).
- `src/components/**/__tests__/`: `payslip`, `payroll` y `worklog` (lógica pura y hooks de cada módulo).
- `src/app/api/work-logs/__tests__/route.test.ts` (POST, 5 casos: creación exitosa, rechazo de período cerrado, rechazo de solapamiento, validación Zod y restricción única ante condición de carrera).
- `src/components/__tests__/`:
  - `characterization.test.tsx` (+ snapshot de `PaySlipModal`, `QuincenalPayrollView` y `WorkLogForm` con fecha congelada).
  - `toast-a11y.test.tsx` (región `aria-live`).
- `prisma/__tests__/reset-demo-guard.test.ts` (5 tests del guard de reset demo).

## Ejecutar

```bash
npm run test        # vitest run (14 archivos / 113 tests)
npm run typecheck   # tsc --noEmit (0 errores)
npm run lint        # eslint . (0 errores, 22 warnings al 2026-12-17)
npm run build       # build de producción + typecheck
```

Snapshots de caracterización: si un cambio intencional de UI/cálculo rompe el snapshot, revisar el diff y regenerar con:

```bash
npx vitest run -u src/components/__tests__
```

No usar usuarios, PIN ni contraseñas reales en fixtures; los datos demo deben estar marcados y limitarse a desarrollo o entorno aislado.

## CI

`.github/workflows/ci.yml` (Node 24) en push a `main`/`develop`/`frontend` y PR:

1. `npm ci` (requiere `DATABASE_URL` y `DIRECT_URL` porque `postinstall` ejecuta `prisma generate`).
2. `npm run typecheck`.
3. `npm run lint`.
4. `npm run test`.
5. `npx prisma migrate deploy` contra PostgreSQL 17 de servicio.
6. `npx prisma migrate diff --source-config-datasource --to-schema ... --exit-code` (valida que las migraciones coincidan con `schema.prisma`; nunca usar `db push`).

## Cobertura pendiente priorizada

### Alta prioridad

- Cierre, reapertura y pago de quincenas (`/api/admin/close-period` y `/api/payroll-periods/[id]/pay`), incluida transaccionalidad y auditoría.
- Aislamiento de permisos `EMPLOYEE` vs `ADMIN` en todos los endpoints (turnos, exportaciones, empleados, consolidado).
- Autenticación y PIN administrativo (incluye eliminar autoseed/PIN por defecto E1.1 y revalidación JWT E1.2).
- Aprobación de usuarios y reset de contraseña (deuda C6/E1.3).
- Cambio de contraseña e importación masiva.
- Exportación administrativa autorizada (`/api/admin/export-quincena-excel`, plantilla).
- Fórmula única de liquidación (E2.2) e IBC/PDF/Excel/consolidado consistentes.
- Paridad de validaciones y cálculo en `PUT /api/work-logs/[id]` (E2.3).
- Condiciones de carrera en creación de turnos (I2: validaciones de solape/máximo fuera de transacción).

### Media prioridad

- Pruebas de comportamiento de componentes React (más allá de snapshots).
- Pruebas visuales responsive (390, 768, 1100 y 1440 px).
- Accesibilidad con teclado y lectores de pantalla (WCAG 2.2).
- Respaldo y restauración en entorno controlado.
- Rate limiting y comportamiento serverless (hoy `Map` en memoria).
- Paginación y validación de estado en `GET /api/work-logs` y `GET /api/locations` (E3.3).

### Baja prioridad

- Pruebas de carga del consolidado (RNF-04: < 2 s con 50 empleados / 1.000 turnos).
- Pruebas de compatibilidad de navegadores.
- Pruebas end-to-end completas.

## Criterios mínimos de aceptación

- `npm run test`, `npm run typecheck` y `npm run build` terminan sin fallos; `npm run lint` sin errores.
- Un empleado no puede obtener ni modificar datos ajenos.
- Un turno de quincena cerrada o pagada no puede crearse, editarse ni eliminarse (HTTP 403); una quincena `PAGADA` no se reabre (400).
- Los totales PDF, Excel y consolidado coinciden con la liquidación aprobada (pendiente E2.2).
- Las operaciones administrativas críticas generan auditoría según la política definida.
