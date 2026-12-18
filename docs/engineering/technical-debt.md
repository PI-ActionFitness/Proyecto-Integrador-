> **Migración documental (2026-12-17):** contenido trasladado desde `nomiflex-docs /nomiflex-cerebro-docs/deudas-tecnicas.md`. La fecha y referencia de verificación del documento original se conservan como contexto histórico; no considerar sus métricas ni su estado como revalidados contra el HEAD actual. Consultar [estado actual](../status/current-status.md) y reauditar antes de tomar decisiones de implementación.

# Deudas Técnicas — Nomiflex

Registro vivo de mejoras técnicas y limpieza detectadas en el código. Marcar con `[x]` cuando se resuelvan.

> **Verificado al 2026-12-17** sobre `nomina-action-fitness` (rama `frontend` @ `53fb943`, árbol limpio; `origin/frontend` en el mismo commit).
> Detalle completo y evidencias: `docs/ESTADO-ACTUAL.md`, `docs/baseline/2026-12-16-auditoria-baseline.md` (hallazgos C1–C6, I1–I11 y roadmap E0–E6) y `docs/audits/2026-12-16-auditoria-visual.md`.

## Resueltas (histórico)

- [x] **Archivos CSS residuales en raíz y `public/`:** `public/test.css`, `tailwind.config.cjs` y estilos duplicados eliminados en la limpieza `34d582a`. La fuente de verdad es `src/app/globals.css`.
- [x] **Uso de `any` en endpoints y componentes:** 0 usos en `src/` (sin `generated`); 78 eliminados en `983381a`. Se añadieron `src/lib/enum-guards.ts` (`isRole`/`isShiftType`, validan contra enums de Prisma y responden 400 en vez de 500), `src/lib/user-error-message.ts` (`errorMessageOf`/`errorCodeOf`/`toUserErrorMessage` con fallback), tipos Prisma (`Prisma.WorkLogWhereInput`, `EmployeeUncheckedUpdateInput`, etc.), `DateValue = string | Date` y tipos compartidos de perfil 360/turno editable. `no-explicit-any` pasó a error; `npx eslint src`: 0 errores, 22 warnings.
- [x] **`implementation_plan.md` desactualizado en la raíz:** movido a `docs/archive/implementation_plan.md` como histórico (sigue describiendo Next 15 + SQLite; no usar como guía).
- [x] **Migraciones versionadas y CI (I3):** `prisma/migrations/0_init` registrada en la base real; CI ejecuta `migrate deploy` sobre Postgres 17 y `migrate diff --exit-code`.
- [x] **Reset demo sin protección (I8):** `prisma/reset-demo-guard.ts` bloquea en producción y exige `RESET_DEMO_CONFIRM` (5 tests).
- [x] **Componentes gigantes y exportaciones por defecto (E4.4):** `PaySlipModal`, `QuincenalPayrollView` y `WorkLogForm` divididos en módulos; exportaciones con nombre en todos los componentes (snapshots de caracterización).
- [x] **Accesibilidad V2 y V3:** modales con `useModalA11y` (Escape, foco atrapado y devuelto, semántica de diálogo) y toasts con `aria-live`.
- [x] **Inter y tema (E4.2 / V8, V10):** Inter con `next/font`; tema antes de la hidratación sin parpadeo y respetando `prefers-color-scheme`.
- [x] **Fechas "hoy" en UTC (E2.7):** `src/lib/colombia-time.ts` para día/mes/año en Colombia (UTC−5).
- [x] **Parámetros legales 2027 (E2.0):** `legal-parameters.ts` con SMMLV/auxilio 2026 y 2027, recargo dominical por fecha (2.00x desde 2027-07-01) y tests `legal-2027`.
- [x] **`NEXT_PUBLIC_ADMIN_PIN`:** ya no aparece en `.env.example` ni en `src/`; sin embargo, el PIN por defecto `"2828"` sigue quemado en `auth.ts` (ver abajo).

## Alta Prioridad (Seguridad e Integridad)

- [x] **(Resuelta 2026-12-18)** **Credenciales demo y PIN por defecto (C1 / E1.1):** `src/lib/auth.ts` siembra automáticamente usuarios con `admin123` / `empleado123` y PIN `2828` cuando `prisma.user.count() === 0`; además, si un `ADMIN` no tiene `securityPin`, se le asigna `"2828"` hasheado (líneas ~85–93). Las cuentas del autoseed nacen `PENDING`, así que en una base vacía ni el administrador puede entrar. Eliminar autoseed/PIN por defecto y exigir configuración segura.
- [x] **(Resuelta 2026-12-18: 12 h y revalidación cada 5 min)** **JWT de 30 días sin revalidar estado/rol (C2 / E1.2):** `src/lib/auth.ts` solo agrega `id/role/employeeId` al token en login; un usuario desactivado o degradado conserva acceso hasta 30 días. Revalidar en callback `jwt` y reducir `maxAge`.
- [x] **(Resuelta 2026-12-18: cambio obligatorio; pendiente la importación masiva, SEC-02)** **Restablecer contraseña la deja igual a la cédula (C6 / E1.3):** `PATCH /api/admin/employees/[id]` con `resetPassword` asigna `documentNumber` como nueva contraseña y el fallback `email contains documentNumber` puede encontrar el usuario equivocado. Migrar a contraseña temporal con cambio obligatorio.
- [ ] **Mensajes de login enumerables y rate limit en memoria (I4, I5 / E1.4):** `auth.ts` distingue "usuario no encontrado" / "contraseña incorrecta"; `src/proxy.ts` usa `Map` en memoria (no compartido entre instancias serverless) con límite de 5/min por IP en POST `/api/auth*` y `/api/register`. Unificar mensajes genéricos y usar rate limit persistente o bloqueo por cuenta.
- [ ] **`documentNumber` no es único (E1.5):** `Employee.documentNumber` no tiene restricción única y por defecto es `"1000000000"`; el login por cédula usa `findFirst`. Limpiar duplicados y agregar único (idealmente por organización cuando llegue E5).
- [ ] **Datos personales reales en seed/auth (I9 / E1.6):** `src/lib/auth.ts` y `prisma/seed.ts`/plantilla usan nombres y cédulas reales (`Milton Daniel Escamilla`, `1127595941`, etc.). Reemplazar por datos ficticios.
- [ ] **Revisar `.env` real (I10):** la baseline detectó una línea suelta sin `CLAVE=` al final; verificar y rotar si es un secreto.
- [x] **(Resuelta 2026-12-18: `src/lib/payroll`; persistencia en E2.5)** **Fuente única de cálculo en servidor y fórmula oficial (C3 / E2.2):** `computeSettlement` (desprendible) y `computePayrollRows` (tabla quincenal) dan netos distintos; la liquidación vive en UI y no se persiste. Medido el 2026-12-17 (coach SMMLV 2026, 5 turnos, quincena 1 de diciembre): tabla `$1.318.609` vs. desprendible `$1.070.720`. La tabla suma el valor completo de las horas de turno al básico (para salario fijo paga dos veces las horas ordinarias); el desprendible calcula `shiftMetrics.otPay` pero no lo suma al devengado salvo ajuste manual. **Pendiente decisión** de gerencia/asesor (fórmula y dominical de salario fijo: 1.90x completo o solo recargo 0.90); recomendación: modelo del desprendible + sumar horas extra. Después, crear módulo de dominio `payroll` en servidor como única fuente con tests de referencia.
- [x] **(Resuelta 2026-12-18: `src/lib/worklog-rules.ts`)** **`PUT /api/work-logs/[id]` incompleto (C4 / E2.3):** no usa Zod ni replica las validaciones del POST (solapes, máximo de horas extra, regla de turno partido) y llama `calculateShiftWithTimes` con `isNextDayHoliday = false` fijo. Reutilizar el mismo cálculo/validaciones que el POST.
- [ ] **Cierre/reapertura/pago no transaccional ni auditado; pago duplicado (I1 / E2.6):** `POST /api/admin/close-period` (acciones CLOSE/REOPEN/PAY) y `POST /api/payroll-periods/[id]/pay` no usan transacción ni `logAudit()`, y el pago está implementado en dos endpoints. Unificar y envolver en transacción auditada.
- [ ] **Cobertura de endpoints críticos:** hay 14 archivos / 113 tests, pero los flujos de cierre, reapertura, pago y aislamiento de permisos (`EMPLOYEE` vs `ADMIN`) siguen sin tests automatizados (solo 5 tests de POST `/api/work-logs` y guard de reset demo).
- [ ] **Parámetros legales 2027 fuera del código:** actualizar en la base a `$1.927.746` los salarios de quienes ganan el mínimo desde el 01-01-2027 (acción en la app, no código) y confirmar los valores con un asesor laboral/contable. Pruebas de condición de carrera al crear turnos (I2: validaciones de solape/máximo fuera de transacción).

## Media Prioridad (Arquitectura, Datos y Mantenibilidad)

- [ ] **E2.1 Tabla de parámetros legales con vigencia en base de datos** (hoy `VALUES_BY_YEAR` está en código; años desconocidos devuelven `isOfficial: false` con el valor del año más cercano).
- [ ] **E2.4 Dinero como enteros en pesos o `Decimal`:** `Employee.baseSalary`, `WorkLog.totalPayment`, `PayrollPeriod.totalAmount` son `Float`.
- [ ] **E2.5 Foto de la liquidación al cerrar (`PayrollRun` / `PayrollLine`):** el cierre solo guarda suma de `totalPayment` y cantidad de turnos; no persiste devengados/deducciones/IBC. `WorkLog.totalPayment` se congela con el salario del momento de creación y no se recalcula si cambia el salario.
- [ ] **Detalles de esquema:** `PayrollPeriod.periodType` es `String` en vez de enum; `AuditLog.userId` guarda correo sin FK; las horas `"HH:mm"` son `String` sin formato garantizado; `Employee.documentNumber` con default `"1000000000"`.
- [ ] **E3.1 Servicios y repositorios; helpers `requireSession`/`requireRole`:** los 17 route handlers validan sesión/rol manualmente y llaman a Prisma directo.
- [ ] **E3.2 Zod en todos los inputs:** solo `POST /api/work-logs` usa `WorkLogSchema`; el resto hace validaciones manuales (extender a empleados, registro, cambio de contraseña, aprobación, etc.).
- [ ] **E3.3 Paginación y validación de estado (I6, I7):** `GET /api/work-logs` de admin devuelve todo sin paginar (incluidos salarios); crear turno no verifica `employee.isActive`; `GET /api/locations` no valida sesión en el handler (solo proxy) y `ensureLocationsSeeded()` escribe en cada GET.
- [ ] **E3.4 Server Components para `/admin` y `/dashboard`:** hoy son páginas cliente que consumen `/api/*`.
- [ ] **E4.1 Migración a utilidades semánticas y puente Tailwind (V7):** el rediseño creó las utilidades y neutralizó fugas, pero los componentes existentes aún usan nombres remapeados (`amber-*` = azul) y reglas de parche frágiles en `globals.css`. Migrar gradualmente.
- [ ] **E4.3 Componentes base:** faltan `Button`, `Card`, `DataTable`, `Modal`, `Badge`; cada modal y tabla tiene implementación propia.
- [ ] **Hallazgos visuales pendientes de la auditoría 2026-12-16:** V4 parcial (botones de solo icono sin nombre/objetivo de 24 px), V7, V9 (textos de 9–11 px), V11 (parcial: `prefers-reduced-motion`), V12 (`scope` en `<th>` y `htmlFor`), V13 (cifras con `tabular-nums`), V14 (radios), V15 (código muerto restante).
- [ ] **22 warnings de ESLint (2026-12-17):** principalmente `react-hooks/set-state-in-effect` y `react-hooks/exhaustive-deps` en hooks/componentes; sin errores.
- [x] **(Resuelta 2026-12-18: integradas en `frontend`, salvo `feature/login-super-admin-ui`)** **E0.1 Estrategia de ramas:** `develop` y `ai-integration-po` siguen divergentes de `frontend` (IA con `AiAuditCache`, `SUPER_ADMIN`, `companyId` que no existen en la auth de `frontend`). Decidir fusión controlada; `docs/archive/implementation_plan.md` puede eliminarse si ya no se necesita el histórico.
- [ ] **Tests de snapshot:** `characterization.test.tsx` protege contra regresiones, pero cualquier cambio intencional de UI/cálculo obliga a revisar el diff y regenerar (`npx vitest run -u src/components/__tests__`); añadir pruebas de comportamiento donde aporten más que el HTML.


## Hallazgos de seguridad revalidados

La revisión estática de `frontend @ 7ee22d7` identificó deuda adicional SEC-01 a SEC-08. La evidencia y remediaciones están en [auditoría API y seguridad](../audits/backend/2026-12-17-api-security-review.md). No marcar como resuelto hasta implementar, probar y revisar los cambios.

## Nueva deuda detectada el 2026-12-18

- [ ] **Importación masiva con la cédula como contraseña (SEC-02):** crea cuentas `ACTIVE` sin marcar `mustChangePassword`.
- [ ] **Valor bruto por turno en vistas de empleado:** `WorkLog.totalPayment` (valor completo del turno) se sigue mostrando como importe en algunas vistas (perfil 360, paneles de quincena del empleado). No es lo que se paga encima del salario; reetiquetar o mostrar `computeShiftPay`.
- [ ] **`companyId = "default"`** en todas las sesiones: las rutas de sedes e IA no aíslan empresas hasta el ADR de multitenancy (E5.1).
- [ ] **`baseSalary` sin fecha de vigencia:** los cambios de salario afectan a periodos abiertos anteriores; valorar historial de salarios.
