# Estado actual de Nomiflex

Fecha de corte: **2026-12-17** · Rama `frontend` @ `53fb943` (árbol limpio; `origin/frontend` en el mismo commit) de `nomina-action-fitness`.

Este documento separa **lo implementado actualmente** de **requisitos aspiracionales o pendientes**. En caso de diferencia, manda el código del repositorio `nomina-action-fitness`; el detalle de auditoría y roadmap vive en `docs/ESTADO-ACTUAL.md` y `docs/baseline/2026-12-16-auditoria-baseline.md` del repo de código.

## Resumen ejecutivo

Nomiflex es una aplicación monolítica full-stack **Next.js 16.5.1 (App Router)** + **React 19.3.1** + **TypeScript 6.0.2 (strict)**, con **Prisma 7.10.1** + `@prisma/adapter-pg` sobre **PostgreSQL** (Supabase/Neon), **NextAuth 4.24.15** (JWT 30 días) y **Tailwind CSS 4.3.5**.

Hoy es una instancia **single-tenant dedicada a Action Fitness**: el gimnasio activo se toma de `CURRENT_TENANT` (`src/lib/tenant.ts`) y no existen `Company`/`Organization` ni aislamiento por `tenantId`.

Métricas verificadas: **17 route handlers**, **14 archivos de test / 113 tests pasando**, typecheck 0 errores, ESLint 0 errores / 22 warnings (reglas de hooks), `any` en `src/` (sin `generated`): 0 (`no-explicit-any` es error).

## Implementado

- Registro/login por correo o cédula + contraseña (bcrypt) con NextAuth; estados `PENDING`, `ACTIVE` e `INACTIVE`; aprobación administrativa de usuarios; cambio de contraseña.
- Segundo factor por PIN (`securityPin` con bcrypt) para `ADMIN`.
- Roles laborales `COACH`, `COACH_PRO`, `ASEADOR`, `ASESOR`; en esta fase solo se habilitan `COACH` y `COACH_PRO` en registro/creación/edición.
- Landing pública de Nomiflex, portal de colaborador (`/dashboard`) y panel gerencial (`/admin`) con consolidado mensual/quincenal, nómina quincenal (`QuincenalPayrollView`), analítica (`ExecutiveAnalyticsDashboard` con Recharts) y perfil 360.
- Gestión de sedes (4 sedes oficiales de Action Fitness Barranquilla, sembradas por `GET /api/locations`), colaboradores y turnos; importación masiva desde Excel y plantilla descargable.
- Turnos (`AM`, `PM`, `PARTIDO`, `INTERMEDIO`, `DESCANSO`) con validación Zod en `POST /api/work-logs`, detección de festivos en servidor, reglas de solape, regla de turno partido y máximo 2 h extras. `PUT` aún no replica todas las validaciones (C4/E2.3).
- Motor de cálculo (`src/lib/calculations.ts`) con valor hora = salario/210 a 4 decimales, jornada nocturna 19:00–06:00 al 35 %, recargos, horas extras, dominicales/festivos, IBC con piso proporcional y auxilio de transporte.
- Parámetros legales versionados por año (`src/lib/legal-parameters.ts`): SMMLV y auxilio 2026–2027, recargo dominical/festivo `1.90x` y `2.00x` desde 2027-07-01 (Ley 2466/2025).
- Fechas de negocio en hora de Colombia (`src/lib/colombia-time.ts`, UTC−5) y fechas de turnos/quincenas en UTC.
- Estados de quincena `EN_CURSO`, `CERRADA` y `PAGADA`; cierre, reapertura y marcación como pagada; bloqueo HTTP `403` de creación/edición/eliminación de turnos en quincenas cerradas o pagadas; `PAGADA` no puede reabrirse (400).
- Exportación Excel de turnos (`/api/export`), Excel quincenal multihoja (`/api/admin/export-quincena-excel`) y PDF del desprendible (`payslip-pdf.ts`) y consolidado (`pdf.ts`) en cliente.
- Auditoría parcial mediante `AuditLog` (`logAudit()`) en ediciones/borrado de turnos y edición de empleados, más campos de auditoría en `PayrollPeriod`.
- Migraciones Prisma versionadas (`prisma/migrations/0_init`) y CI (GitHub Actions) con `npm ci`, typecheck, lint, test, `migrate deploy` sobre Postgres 17 y `migrate diff --exit-code`.
- Scripts Bash y PowerShell de respaldo y restauración PostgreSQL (`backup-db`/`restore-db`); `db:reset-demo` protegido por `reset-demo-guard.ts` (bloquea en producción y exige `RESET_DEMO_CONFIRM`).
- Componentes modulares por carpeta funcional (`shell`, `payslip`, `payroll`, `worklog`, `admin`), accesibilidad de modales (`useModalA11y`) y toasts (`aria-live`), Inter vía `next/font` y tema claro/oscuro sin parpadeo.

## Pendientes inmediatos (ordenados)

1. **E2.2 — Fórmula única de liquidación (decisión de gerencia/asesor):** la tabla quincenal y el desprendible dan netos distintos. Medición 2026-12-17 (coach SMMLV 2026, 5 turnos, quincena 1 de diciembre): tabla `$1.318.609` vs. desprendible `$1.070.720`. La tabla suma el valor completo de las horas de turno al básico (duplica horas ordinarias en salario fijo) y el desprendible no suma `shiftMetrics.otPay` salvo ajuste manual. Recomendación: modelo del desprendible + sumar horas extra; confirmar dominical de salario fijo (1.90x completo o solo recargo 0.90); luego crear módulo de dominio `payroll` único en servidor.
2. **Parámetros 2027 en base (acción en la app, no código):** actualizar a `$1.927.746` los salarios de quienes ganan el mínimo desde el 2027-01-01 y confirmar valores con asesor laboral/contable.
3. **Seguridad crítica E1 (E1.1–E1.6):** eliminar autoseed/PIN por defecto, revalidar estado/rol en JWT, corregir reset de contraseña (= cédula), mensajes de login genéricos y rate limit persistente, `documentNumber` único, reemplazar datos personales reales del seed/auth y revisar `.env`.
4. **Integridad financiera E2.3–E2.6:** completar validaciones de `PUT /api/work-logs/[id]`, transaccionar y auditar cierre/reapertura/pago, unificar endpoints de pago, foto de liquidación al cerrar (`PayrollRun`/`PayrollLine`), parámetros legales en BD (E2.1), dinero entero/`Decimal` (E2.4) y pruebas de condición de carrera.
5. **Calidad E3:** servicios/repositorios y helpers `requireSession`/`requireRole`, Zod en todos los inputs, paginación/validación de estado, Server Components.
6. **Sistema visual E4:** migrar componentes a utilidades semánticas (E4.1), componentes base (E4.3), ajustes visuales pendientes de la auditoría 2026-12-16.
7. **Multitenancy real (Etapa 5):** `Organization` + `Membership`, `organizationId`/RLS y migración con Action Fitness como organización por defecto (ADR E5.1 previo).
8. **Tests de endpoints críticos:** cierre, reapertura, pago y aislamiento de permisos `EMPLOYEE` vs `ADMIN`.

## No implementado o incompleto

- Multitenancy real: no existen `Company`/`Organization` ni `tenantId`; `CURRENT_TENANT` fijo a Action Fitness.
- Super Administrador SaaS global y panel multiempresa (solo esbozado en `develop`/`ai-integration-po`, sin integrar a `frontend`).
- Módulo de IA (alertas, resumen ejecutivo y asistente en lenguaje natural; trabajo sin integrar en `develop`).
- CRUD de sedes y filtro por empresa.
- Auditoría completa de cierres/reaperturas/pagos e importación masiva/cambio de contraseña.
- Transacciones en cierre/reapertura/pago y en la validación de solapes/máximo de horas extras al crear turnos.
- Persistencia del desglose granular de horas extras y de la liquidación al cerrar.
- Consistencia única de IBC/fórmula entre PDF, Excel y tabla quincenal.
- Rate limiting distribuido para producción serverless (hoy `Map` en memoria).
- Recuperación segura de contraseña, proveedor externo de correo/notificaciones e integración bancaria.
- Etapas E3/E4/E5/E6 del roadmap (servicios, sistema visual restante, multitenancy, producto/IA).

## Contradicciones y brechas conocidas

- Los documentos de producto (SRS, `PRODUCT_BACKLOG.md`, Sprint Backlog) describen un SaaS multiempresa objetivo; el código actual es single-tenant.
- `Nomiflex_Sprint_Backlog_Sprint_.md` es un `.docx` de Word con extensión `.md` que referencia un `DOCS.md` inexistente y ramas `feature/multi-tenant` / `feature/landing-page`; incluye nota de alineación al 2026-12-17 y su plan (Sprint 1) no está ejecutado.
- Dos liquidaciones UI coexisten a propósito hasta la decisión E2.2 (ver `decisiones.md` §11).
- `WorkLog.totalPayment` se congela con el salario del momento de creación y no se recalcula si cambia el salario.
- Hay 22 warnings de ESLint (no errores), principalmente reglas de hooks; la migración a utilidades semánticas de Tailwind y componentes base está pendiente.
- La rama `develop` y `ai-integration-po` están divergentes de `frontend` (`AiAuditCache`, `SUPER_ADMIN`, `companyId` que no existen en la auth de `frontend`).

## Recomendación de lectura

Cuando exista una diferencia entre documentación aspiracional y código, conservar el código como estado actual y registrar la diferencia en `dudas-tecnicas.md` y `deudas-tecnicas.md` hasta que exista una decisión aprobada.
