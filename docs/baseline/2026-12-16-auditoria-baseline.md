# Baseline técnica — Action Fitness

- **Fecha:** 2026-12-16
- **Rama auditada:** `frontend` @ `7e8ed18` (más un cambio sin commit en `src/app/globals.css`: hex en minúsculas y spinners de inputs numéricos ocultos)
- **Alcance:** auditoría de solo lectura. No se modificó código.
- **Propósito:** punto de partida medible para la evolución hacia una plataforma SaaS multitenant. Cada etapa del roadmap debe actualizar la sección "Métricas" al cerrarse.

---

## 1. Métricas de referencia

| Métrica | Valor baseline | Cómo medir |
|---|---|---|
| Tests | 36 pasan / 3 archivos (29 cálculos, 2 excel, 5 POST work-logs) — **E0: 43 / 4** (+7 guard de reset) — **2026-12-17: 89 / 9** (caracterización + cálculos extraídos) — **2026-12-18 (integración): 161 / 24** — **2026-12-18 (E2.3): 171 / 25** — **2026-12-18 (E1.1–E1.2): 180 / 26** | `npm test` |
| Type-check | 0 errores | `npx tsc --noEmit` |
| Lint `src/` | 0 errores, ~176 warnings — **2026-12-17: 0 errores, 22 warnings** (solo reglas de hooks) — **2026-12-18 (integración): 0 errores, 25 warnings** | `npx eslint src` |
| Lint total | 15 errores, todos en `.opencode/` (tooling, no app) — **E0: 0 errores** (`.opencode/` excluido) | `npm run lint` |
| `any` en `src/` (sin generated) | 76 — **2026-12-17: 0** (`no-explicit-any` como error) | `grep -rn ": any\|as any" src --include=*.ts* \| grep -v generated \| wc -l` |
| Client components | 22 de 24 `.tsx` | `grep -rl '"use client"' src \| wc -l` |
| Componentes con default export | 14 — **2026-12-17: 0** (solo archivos de convención de Next) | — |
| Componentes > 800 líneas | 3 (PaySlipModal 1077, QuincenalPayrollView 878, WorkLogForm 821) — **2026-12-17: 0** (orquestadores de 131, 104 y 102 líneas) | `wc -l` |
| Migraciones versionadas | 0 (se usa `prisma db push`) — **E0: 1 (`0_init`), registrada en la base real** — **2026-12-18: 2** (`1_locations_and_ai_cache`, marcada como aplicada en la base real) | `ls prisma/migrations` |
| CI | No existe — **E0: `.github/workflows/ci.yml`** (typecheck, lint, test, migraciones vs schema) | `ls .github` |
| Divergencia `develop` vs `frontend` | develop +6 / −7 | `git rev-list --count` |

---

## 2. Arquitectura actual

- Monolito Next.js 16 (App Router) + React 19 + TypeScript strict.
- PostgreSQL (Supabase/Neon) con Prisma 7 (`prisma-client`, adapter pg, salida en `src/generated/prisma`, configuración en `prisma.config.ts`).
- NextAuth 4 con Credentials y estrategia JWT de 30 días.
- `src/proxy.ts` (convención de Next 16): `withAuth`, redirección por rol, rate limit en memoria.
- **Presentación:** `/admin` y `/dashboard` son páginas cliente que consumen `/api/*` con `fetch`. Solo `layout.tsx` y la landing son Server Components.
- **API:** 17 route handlers. Cada uno valida, aplica reglas de negocio y llama a Prisma directamente. No hay capa de servicios ni repositorios.
- **Dominio puro y probado:** `src/lib/calculations.ts` (horas diurnas/nocturnas, recargos, horas extra) y `src/lib/constants.ts` (festivos de Colombia con Ley Emiliani y Pascua, turnos, parámetros legales).
- **Documentos:** `pdf.ts`, `payslip-pdf.ts` (jsPDF), `excel.ts`, `multi-sheet-payroll-excel.ts` (xlsx-js-style).

### Estado de los módulos

| Módulo | Estado |
|---|---|
| Registro público con aprobación de gerencia (PENDING → ACTIVE) | ✅ Existe |
| Login por correo o cédula, PIN para ADMIN | ✅ Existe (ver C1, C2) |
| Registro de turnos con cálculo en vivo, validación de solapes, máximo 2h extra, regla de turno partido | ✅ Existe |
| Consolidado gerencial y dashboard ejecutivo (Recharts) | ✅ Existe |
| Ciclo de quincena EN_CURSO → CERRADA → PAGADA y reapertura | ✅ Existe (no transaccional ni auditado) |
| Desprendible PDF y Excel multihoja | ✅ Existe |
| Importación masiva de empleados desde Excel | ✅ Existe |
| AuditLog | 🟡 Parcial: solo edición y borrado de turnos y empleados |
| Liquidación (IBC, salud y pensión 4%, auxilio de transporte) | 🟡 Parcial: solo en la UI y sin persistir |
| Sedes (`Location`) | 🟡 Parcial: lista fija de Barranquilla sembrada en un GET |
| Roles | 🟡 Parcial: ADMIN y EMPLOYEE (SUPER_ADMIN solo en `develop`) |
| Organizaciones / multitenancy | ❌ No existe |
| Programación de turnos | ❌ No existe |
| Migraciones, CI, E2E | ❌ No existen |
| Importador asistido por IA | ❌ No existe (en `develop` hay auditor y explicador IA, no importador) |

### Modelo de datos

`User 1–0..1 Employee N–1 Location`; `Employee 1–N WorkLog N–1 Location`; `PayrollPeriod` (`periodCode` único); `AuditLog` (sin relaciones).

Debilidades:
- Dinero en `Float` (`baseSalary`, `totalPayment`, `totalAmount`).
- `Employee.documentNumber` no es único y tiene el valor por defecto `"1000000000"`, aunque el login por cédula usa `findFirst`.
- `PayrollPeriod.periodType` es `String` en vez de enum; `AuditLog.userId` guarda un correo, no un FK.
- Las horas de `WorkLog` son `String` sin formato garantizado.
- `WorkLog.totalPayment` se calcula con el salario vigente al crear el turno y no se recalcula si el salario cambia (comportamiento no documentado).

---

## 3. Sistema visual (`src/app/globals.css`)

**Fuente de verdad. No se reemplaza la paleta.**

- Tokens en `:root` y `[data-theme="dark"]`: superficies, bordes, brand (azul `#1263aa`), dollar (verde `#517a54`), danger, warning (ámbar `#f59e0b`), elevaciones y `--chart-*`. Texto y superficie oscura: marrón `#302b27`. Fondo claro: `#f7f7f6`.
- `@theme inline` **reasigna nombres de la paleta de Tailwind a tokens**:
  - `amber-*`, `blue-*`, `purple-*`, `indigo-*`, `cyan`, `sky`, `teal` → **azul de marca** (¡`text-amber-500` es azul!).
  - `emerald-*` → verde financiero (dollar).
  - `slate-*` → superficies y texto.
  - `red-*` y `rose-*` → danger; `orange-*` → warning (el ámbar real).
  - `shadow-*` → elevaciones.
- Reglas de parche por clase al final del archivo (texto sobre `.bg-slate-900`, contraste en modo oscuro, `.navbar-surface`, foco). Dependen de la especificidad: son frágiles.
- El tema se aplica en un `useEffect` del `Navbar` con `localStorage` → parpadeo en modo oscuro.
- Inter no se carga (no hay `next/font` ni `@import`).
- Código muerto: `tailwind.config.cjs` (sin `@config`, no tiene efecto en Tailwind 4), las 36 clases `animate-in` (no está instalado `tailwindcss-animate`), `public/test.css`.
- `auditoria-sistema-visual.txt` (2026-12-15) está desactualizado: describe la marca como violeta.

---

## 4. Hallazgos

### 🔴 Críticos

| ID | Hallazgo | Archivos |
|---|---|---|
| C1 | Credenciales por defecto: autoseed `admin123` / PIN `2828` si `User` está vacío; si un ADMIN no tiene PIN se le asigna `2828` | `src/lib/auth.ts`, `prisma/seed.ts` |
| C2 | El JWT de 30 días nunca vuelve a consultar el estado ni el rol en la base: un usuario desactivado conserva el acceso | `src/lib/auth.ts` (callbacks) |
| C3 | La liquidación (IBC, deducciones, transporte) se calcula solo en el cliente, duplicada, sin tests y sin persistir; el cierre solo guarda la suma de turnos | `src/components/PaySlipModal.tsx`, `src/components/QuincenalPayrollView.tsx`, `api/admin/close-period` |
| C4 | El PUT de turnos recalcula sin `isNextDayHoliday`, sin Zod, sin validar solapes ni horas extra ni turno partido | `src/app/api/work-logs/[id]/route.ts` |
| C5 | Parámetros legales fijados en 2026 (SMMLV, auxilio de transporte, divisor 210, recargo 1.90) sin fecha de vigencia. **Fecha límite: 2027-01-01** | `src/lib/constants.ts` |
| C6 | Restablecer contraseña la deja igual a la cédula; el respaldo `email contains documentNumber` puede encontrar al usuario equivocado | `src/app/api/admin/employees/[id]/route.ts` |

### 🟠 Importantes

- I1 — El cierre, la reapertura y el pago no son transaccionales y no se auditan; el pago está implementado dos veces (`close-period` con action PAY y `payroll-periods/[id]/pay`).
- I2 — Condición de carrera al crear turnos (solape y máximo diario se validan con lecturas fuera de transacción).
- I3 — Sin migraciones versionadas (`db push`). **Bloquea la Etapa 5.**
- I4 — Rate limit en memoria (no funciona en serverless) que limita todo POST a `/api/auth` a 5/min por IP.
- I5 — Los mensajes de login permiten enumerar usuarios.
- I6 — No se verifica `employee.isActive` al crear un turno.
- I7 — `GET /api/work-logs` de admin devuelve todo sin paginar, incluidos salarios.
- I8 — `prisma/reset-demo.ts` borra todas las tablas sin protección por entorno.
- I9 — Datos personales reales (nombre y cédula) en el seed de `auth.ts`.
- I10 — `.env` termina con una línea suelta sin `CLAVE=` que parece un secreto. Revisarla y rotarla si es una contraseña.
- I11 — Ramas divergentes: `develop`/`ai-integration-po` (IA, `AiAuditCache`) parten de `5f46352`, anterior a la migración a Prisma 7 y `proxy.ts`. **Corregido en E0:** `develop` no modifica `middleware.ts` ni el generator; su delta es aditivo (17 archivos, ~2.600 líneas, casi todo en `src/infrastructure/ai` y `src/app/api/ai`) y usa `@/lib/prisma`. Solo choca con `frontend` en `prisma/schema.prisma` (añade `AiAuditCache`), `src/app/admin/page.tsx` y `src/components/PaySlipModal.tsx`. Sus rutas leen `session.user.companyId` y `SUPER_ADMIN`, que no existen en la auth de `frontend`.

### 🟢 Mejoras

- 76 `any`; 14 default exports (CLAUDE.md pide named exports).
- Componentes gigantes (> 800 líneas).
- `NEXT_PUBLIC_ADMIN_PIN` documentada pero sin uso (y el prefijo la expondría al navegador).
- `implementation_plan.md` desactualizado (dice Next 15 + SQLite).
- Problemas visuales de la sección 3.

### Supuestos no verificados

- No se ejecutó la app ni se consultó la base: se desconoce si hay cédulas duplicadas o administradores sin PIN en producción.
- `bulk-import`, `consolidated` y los generadores de Excel y PDF se leyeron solo en parte.
- Los valores legales de 2027 (SMMLV, aumento del recargo dominical por la Ley 2466 de 2025) deben confirmarse con un asesor laboral o contable.

---

## 5. Multitenancy: análisis preliminar

| Opción | A favor | En contra |
|---|---|---|
| Base por tenant | Máximo aislamiento | Costo, migraciones ×N, conexiones |
| Schema por tenant | Buen aislamiento | Prisma lo soporta mal con schemas dinámicos |
| **Schema compartido + `organizationId` + RLS** | Barato, una sola migración, encaja con Supabase/Neon | Riesgo de olvidar un filtro → se mitiga con cliente Prisma acotado + RLS |

**Propuesta:** schema compartido (requiere un ADR antes de implementar). Incluye:
- Separar **reglas legales del país** (CST, festivos, SMMLV) de **reglas operativas por organización** (turno partido de lunes a viernes, coach solo AM el fin de semana). Hoy están mezcladas en `constants.ts` y en el POST de turnos.
- `Membership(user, organization, role)`.
- Únicos compuestos: `(orgId, periodCode)`, `(orgId, documentNumber)`, `(orgId, Location.name)`.
- Migración: organización por defecto "Action Fitness" → rellenar `orgId` → `NOT NULL`.

---

## 6. Roadmap

Estado: `[ ]` pendiente · `[~]` en curso · `[x]` hecho.

### Etapa 0 — Estabilizar la base
- [~] E0.1 Decidir la estrategia de ramas y fusionar `develop` en `frontend` de forma controlada (I11). Depende de E0.2: `AiAuditCache` debe entrar como migración `1_…` sobre `0_init`
  - [x] 2026-12-18: rama `integration/locations-to-frontend` (desde `frontend`) con `feature/locations-management`, que ya contenía `develop`, `ai-integration-po`, `admin-shift-status-view` y `employee-dashboard-ux`
  - [x] Migración `1_locations_and_ai_cache`: los cambios ya estaban en la base real por `db push`; se generó sobre Postgres en Docker y se marcó como aplicada en la base real con `migrate resolve`
  - [x] 2026-12-18: fusionada en `frontend` (fast-forward, sin borrar ramas); queda fuera `feature/login-super-admin-ui` (2 commits)
- [x] E0.2 Línea base de migraciones (I3)
  - [x] `prisma/migrations/0_init` generada desde `schema.prisma` y `migration_lock.toml`; `.gitignore` ya no ignora `migration.sql`
  - [x] Verificado en un Postgres 17 desechable: `migrate deploy` aplica y `migrate diff` no detecta diferencias
  - [x] Drift base real vs `0_init`: **ninguno** (2026-12-16). La base tiene 6 tablas, sin `_prisma_migrations` ni `AiAuditCache`
  - [x] `0_init` marcada como aplicada en la base real (2026-12-16); `migrate status`: "Database schema is up to date"
  - [x] README: `migrate deploy` para instalar y `migrate dev` para cambios; `db push` desaconsejado
- [x] E0.3 CI en `.github/workflows/ci.yml`: `npm ci`, typecheck, lint, test, `migrate deploy` en un Postgres de servicio y `migrate diff --exit-code`; `.opencode/` excluido del lint; script `typecheck`. Pendiente: primera ejecución en GitHub (requiere push)
- [x] E0.4 `reset-demo.ts` protegido: bloqueado si `NODE_ENV` o `VERCEL_ENV` es `production`, exige `RESET_DEMO_CONFIRM="usuario@host/base"`, carga `.env` antes del guard y borra dentro de una transacción. Guard puro en `prisma/reset-demo-guard.ts` con 7 tests
- [ ] E0.5 Decidir qué hacer con el cambio sin commit de `globals.css`

### Etapa 1 — Seguridad crítica
- [x] E1.1 Eliminar el autoseed y el PIN por defecto (C1). 2026-12-18: `authorize` ya no crea usuarios ni asigna PIN; un ADMIN sin PIN es rechazado. Verificado antes en la base real: 1 ADMIN, con PIN. El alta inicial queda en `prisma db seed` (con credenciales fijas: ver E1.6)
- [x] E1.2 Revalidar estado y rol en el callback `jwt` y reducir `maxAge` (C2). 2026-12-18: `maxAge` 12 h; cada 5 min se relee rol y estado (`src/lib/auth-revalidation.ts`); cuenta inactiva, pendiente, borrada o con empleado inactivo → sesión revocada (NextAuth 4.24 borra la cookie si `jwt` lanza). El middleware (`proxy.ts`) solo decodifica el token: la página puede cargar, pero las API devuelven 401
- [x] E1.3 Restablecimiento con contraseña temporal y cambio obligatorio (C6). 2026-12-18: la cédula queda como temporal (decisión del usuario) con `User.mustChangePassword`; `proxy.ts` redirige a `/cambiar-contrasena` y las API responden 403 hasta cambiarla; sin búsqueda por `email contains`; reinicio auditado; mínimo 8 caracteres. **C6 resuelto**
- [ ] E1.4 Mensajes de login genéricos; rate limit persistente o bloqueo por cuenta (I4, I5)
- [ ] E1.5 `documentNumber` único (limpiar duplicados antes)
- [ ] E1.6 Quitar datos personales reales del seed (I9); revisar `.env` (I10)

### Etapa 2 — Integridad financiera
- [x] E2.0 **Parámetros legales 2027 cargados antes del 2027-01-01** (C5). `src/lib/legal-parameters.ts`: SMMLV $1.927.746 y auxilio $294.254 (acuerdo tripartito del 15-12-2026), tope de auxilio 2 SMMLV ($3.855.492) y recargo dominical/festivo 2.00x desde el 01-07-2027 (Ley 2466, art. 14). Cada cálculo usa el año o la fecha de su periodo; los periodos de 2026 no cambian (snapshots idénticos)
  - Pendiente fuera del código: subir en la base a $1.927.746 los salarios de quienes ganan el mínimo, desde el 01-01-2027
  - Decisión conservada: entre el 01-07-2025 y el 30-06-2026 la ley fijaba 1.80x, pero se mantiene 1.90x para no alterar lo ya liquidado
- [ ] E2.1 Tabla de parámetros legales con fecha de vigencia (C5)
- [x] E2.2 Módulo de dominio `payroll` en el servidor como única fuente de cálculo, con tests de desprendibles de referencia (C3). Confirmado al dividir: `computeSettlement` (desprendible) y `computePayrollRows` (tabla) dan netos distintos para el mismo empleado (IBC, transporte y mínimo legal calculados distinto); ambas ya están aisladas y con tests
  - 2026-12-18: `src/lib/payroll` (`computeShiftPay`, `computePeriodSupplements`, `settlePeriod`). Salario fijo: encima del básico solo se pagan recargos, horas extra (desde la 8.ª hora del turno; nocturna 1,75×; en festivo se suman recargos) y las horas ordinarias de los turnos marcados como día extra (`WorkLog.isExtraDay`). La tabla, el desprendible, el PDF, el Excel, la explicación IA y la tarjeta "Nómina estimada" usan el mismo módulo. Verificado a mano y de punta a punta: neto Q2 dic-2026 del coach $1.205.341 en Excel, tabla y desprendible. Pendiente E2.5: persistir la liquidación al cerrar
  - Medido el 2026-12-17: la tabla cuenta dos veces las horas ordinarias de personal con salario fijo (+23 % en el caso de prueba) y el desprendible omite el pago de horas extra salvo ajuste manual. **Pendiente de decisión** de la gerencia o asesor laboral: fórmula correcta y tratamiento del dominical (1.90x completo o solo el recargo para salario fijo)
- [x] E2.3 El PUT de turnos usa el mismo cálculo y validaciones que el POST (C4). 2026-12-18: reglas y cálculo en `src/lib/worklog-rules.ts`, compartido por POST y PUT; el PUT excluye el propio turno de solapes y acumulado diario, recalcula festivo y recargo del día siguiente. 9 tests nuevos del PUT. Corregido además el mensaje de error de Zod 4 (antes devolvía el JSON del error)
- [x] E2.7 La fecha por defecto del formulario de turnos se calculaba en UTC: desde las 19:00 hora Colombia proponía el día siguiente. `src/lib/colombia-time.ts` (UTC−5) para el formulario, el año legal en curso y los valores por defecto de la exportación quincenal
- [ ] E2.4 Dinero como enteros en pesos o `Decimal`
- [ ] E2.5 Foto de la liquidación al cerrar (`PayrollRun` / `PayrollLine`)
- [ ] E2.6 Cierre transaccional y auditado; unificar los endpoints de pago (I1, I2)

### Etapa 3 — Capas y contratos
- [ ] E3.1 Servicios y repositorios; helpers `requireSession` / `requireRole`
- [ ] E3.2 Zod en todos los inputs; manejo de errores unificado
- [ ] E3.3 Paginación (I7); validar `isActive` (I6)
- [ ] E3.4 Server Components para la carga de datos de `/admin`

### Etapa 4 — Sistema visual (sin cambiar la paleta)
- [~] E4.0 Accesibilidad bloqueante (fugas de color corregidas en `globals.css`; faltan `aria-live` y botones de icono): 29 fugas a la paleta por defecto (ilegibles en oscuro), `aria-live` en toasts, nombres y objetivos de 24 px en botones de icono — ver `docs/audits/2026-12-16-auditoria-visual.md` (V1, V3, V4)
- [~] E4.1 Utilidades semánticas en `@theme` (creadas y usadas en el marco nuevo; falta migrar los componentes existentes) (`bg-surface`, `text-brand`, `text-money`…), migración gradual
- [x] E4.2 Inter con `next/font`; tema aplicado antes del primer render
- [ ] E4.3 Componentes base: Button, Card, DataTable, Modal, Badge
- [x] E4.4 Dividir componentes de más de 800 líneas; eliminar código muerto. Hecho: limpieza (`34d582a`) y división en `components/payslip`, `components/payroll` y `components/worklog`, con snapshots de caracterización. Exportación con nombre en todos los componentes (2026-12-17)

### Etapa 5 — Base multitenant
- [ ] E5.1 ADR de multitenancy
- [ ] E5.2 `Organization`, `Membership`, roles por organización
- [ ] E5.3 Cliente Prisma acotado por tenant + RLS
- [ ] E5.4 Reglas operativas configurables por organización
- [ ] E5.5 Migración con rellenado de datos

### Etapa 6 — Producto
- [ ] E6.1 Programación de turnos
- [ ] E6.2 Control de acceso granular (SUPER_ADMIN, ORG_ADMIN, LOCATION_MANAGER, EMPLOYEE)
- [ ] E6.3 Importación asistida por IA: tablas intermedias, mapeo, confianza, validación humana, vista previa (base determinista: alias de encabezados de `bulk-import`)
- [ ] E6.4 Integrar la IA de `develop` después de revisarla

---

## 7. Registro de cambios de esta baseline

| Fecha | Cambio |
|---|---|
| 2026-12-16 | Baseline inicial |
| 2026-12-18 | E2.2 cerrada (**C3 resuelto** salvo persistencia, E2.5) y E1.3 cerrada (**C6 resuelto**). Migraciones `2_worklog_extra_day` y `3_user_must_change_password`. Salarios bajo el mínimo 2026 ajustados en la base real con `prisma/adjust-salaries.ts` (auditado); el incremento 2027 queda listo para el 1 de enero |
| 2026-12-18 | E1.1 y E1.2 cerradas (**C1 y C2 resueltos**): sin autoseed ni PIN por defecto; sesión de 12 h revalidada cada 5 min. Probado con `curl` contra Postgres en Docker |
| 2026-12-18 | E2.3 cerrada (**C4 resuelto**). `useModalA11y` devuelve el foco a un respaldo si el disparador salió del DOM. Código integrado alineado con el sistema visual (tonos reasignados, sin emojis ni degradado en la IA, exportaciones con nombre) |
| 2026-12-18 | E0.1 en curso: rama `integration/locations-to-frontend`. HU-3.1/HU-3.2 (sedes), HU-09/HU-11 (IA) y paneles de turnos integrados; migración `1_locations_and_ai_cache`. Hallazgo: la base real tenía esos cambios por `db push` sin migración |
| 2026-12-17 | E2.2 analizado: ambas liquidaciones tienen errores; queda pendiente la decisión de fórmula |
| 2026-12-17 | Tipado: 0 `any`; validación de `role` y `shiftType` contra los enums (400 en vez de 500) |
| 2026-12-17 | E4.4 cerrada: exportación con nombre en los 12 componentes restantes |
| 2026-12-17 | V2: los 9 modales con semántica de diálogo, Escape, foco atrapado y devuelto (`useModalA11y`); V4 parcial: botones de cierre con nombre |
| 2026-12-17 | V3: toasts anunciados por lectores de pantalla (región `aria-live`) |
| 2026-12-17 | E2.7: fechas de "hoy" en hora de Colombia |
| 2026-12-17 | E2.0: parámetros legales 2027 por año y recargo dominical por fecha |
| 2026-12-17 | Limpieza (`34d582a`) y división de los 3 componentes gigantes sin cambio de comportamiento (snapshots de caracterización idénticos). Nuevo hallazgo E2.7 (fecha en UTC); C3 confirmado con funciones aisladas |
| 2026-12-16 | Rediseño Nomiflex (marca de plataforma + Action Fitness como gimnasio activo) en `docs/design/2026-12-16-rediseno-nomiflex.md`: E4.2 hecha, E4.0 y E4.1 en curso |
| 2026-12-16 | E0.2 cerrada: `0_init` registrada en la base real con `migrate resolve`; README actualizado. **I3 resuelto** |
| 2026-12-16 | Auditoría visual y de accesibilidad en `docs/audits/2026-12-16-auditoria-visual.md` (5,0/10; reemplaza a `auditoria-sistema-visual.txt`); se añade E4.0 |
| 2026-12-16 | E0.2: sin drift entre la base real y `0_init`; lista para `migrate resolve` |
| 2026-12-16 | Etapa 0 en curso: E0.3 y E0.4 hechas, E0.2 parcial; I11 corregido tras comparar ramas. Hallazgo nuevo: `npm ci` falla sin `DIRECT_URL` (postinstall → `prisma generate`) |
