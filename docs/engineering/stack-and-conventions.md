> **Migración y revalidación parcial (2026-12-17):** el contenido original se trasladó desde `nomiflex-docs /nomiflex-cerebro-docs/stack-y-convenciones.md`. Se contrastaron los rangos declarados de dependencias y scripts con `package.json` en `frontend @ 7ee22d738c54`. Las versiones exactas resueltas y las métricas de calidad no se revalidaron. Consultar [estado actual](../status/current-status.md).

# Stack Tecnológico y Convenciones — Nomiflex

> Estado verificado al **2026-12-17** (rama `frontend` @ `53fb943`, árbol limpio). Versiones tomadas de `package.json` y `package-lock.json` del repo `nomina-action-fitness`.

## 1. Stack Tecnológico Oficial

- **Framework:** Next.js `^16.5.1` (App Router, Turbopack) con React `^19.3.1` y React DOM `^19.3.1`. Node 24 en CI.
- **Lenguaje:** TypeScript `^6.0.2` en modo estricto (`tsconfig.json`), alias `@/*` → `./src/*`.
- **Base de Datos y ORM:** PostgreSQL (Supabase / Neon con `DATABASE_URL` pooler y `DIRECT_URL` directa). Prisma `^7.10.1` con `@prisma/adapter-pg` (`PrismaPg` en `src/lib/prisma.ts`), generator `prisma-client` con salida en `src/generated/prisma` y configuración en `prisma.config.ts` (datasource = `DIRECT_URL`).
- **Autenticación:** NextAuth `^4.24.15` (JWT, `maxAge` 30 días, `CredentialsProvider`) + `bcryptjs` `^3.0.3`.
- **Estilos y UI:** Tailwind CSS `^4.3.5` con `@tailwindcss/postcss` (sin `tailwind.config`; tokens y `@theme inline` en `src/app/globals.css`), `lucide-react` `^1.91.0` (iconos), `recharts` `^3.11.3` (gráficas). No hay `clsx`/`tailwind-merge` instalados actualmente.
- **Formularios y Validación:** `react-hook-form` `^7.93.0` + `@hookform/resolvers` `^7.0.16` + `zod` `^4.6.7`.
- **Reportes y Exportación:** `jspdf` `^4.2.1` + `jspdf-autotable` `^5.0.9` (PDF en cliente) y `xlsx-js-style` `^1.2.0` (Excel estilizado).
- **Testing y calidad:** Vitest `^5.1.2` (`environment: "node"`; ver `vitest.config.mts`), ESLint `^9.39.5` con `eslint-config-next` `^16.5.1` (flat config en `eslint.config.mjs`), `tsx` para scripts.

### Scripts npm

| Script | Comando | Uso |
|---|---|---|
| `dev` | `next dev` | Desarrollo local. |
| `build` | `next build` | Build de producción + typecheck. |
| `start` | `next start` | Servidor de producción. |
| `lint` | `eslint .` | Lint (`.opencode/**` y `src/generated/prisma/**` ignorados). |
| `typecheck` | `tsc --noEmit` | Verificación de tipos sin emitir. |
| `test` | `vitest run` | Suite completa (14 archivos / 113 tests al 2026-12-17). |
| `postinstall` | `prisma generate` | Genera el cliente en `src/generated/prisma` (requiere `DIRECT_URL` en install/CI). |
| `prepare` | `husky` | Activa los git hooks de `.husky/` al hacer `npm install` (ver §5). |
| `db:reset-demo` | `npx tsx prisma/reset-demo.ts` | Limpia datos demo; protegido por `reset-demo-guard.ts` (bloquea en producción y exige `RESET_DEMO_CONFIRM`). |
| `backup` / `restore` | `bash scripts/backup-db.sh` / `restore-db.sh` | Respaldo/restauración con `pg_dump`/`psql` (hay equivalentes `.ps1`). |

### Variables de entorno (`.env.example`)

`DATABASE_URL` (pooler, p. ej. puerto 6543 con `pgbouncer=true`), `DIRECT_URL` (conexión directa, puerto 5432; usada por migraciones y `prisma.config.ts`), `NEXTAUTH_URL`, `NEXTAUTH_SECRET`. `NEXT_PUBLIC_ADMIN_PIN` ya no aparece en `.env.example` ni se usa en `src/`.
Nota: `npm ci` falla sin `DIRECT_URL` porque `postinstall` ejecuta `prisma generate` (el CI define `DATABASE_URL` y `DIRECT_URL`).

## 2. Convenciones de Código, UI y API

- **Idioma del dominio:** código, tipos, nombres de archivos y endpoints en inglés (`WorkLog`, `PayrollPeriod`, `close-period`); mensajes de error, etiquetas UI, comentarios de negocio y reportes en español claro adaptado a la normativa colombiana.
- **Exportaciones con nombre:** todos los componentes y funciones nuevos usan `export function`/`export const`. Solo los archivos de convención de Next (`page`, `layout`, `loading`, `error`, `not-found`) y `src/proxy.ts` mantienen `export default`.
- **Barriles:** cada carpeta de funcionalidad tiene `index.ts` con `export *`; importar desde `@/components/<carpeta>` (ej. `import { PaySlipModal } from "@/components/payslip"`).
- **Patrón modular de componentes:** cálculo/reglas puras en `*-calculations.ts`/`*-rules.ts` (sin React, testeadas), estado y fetch en `use*.ts`, presentación en subcomponentes y un orquestador delgado (~100–130 líneas). Ver `docs/architecture/componentes.md`.
- **Orden de hooks/efectos:** en `usePaySlipForm` y `useWorkLogForm` los efectos sincronizan campos dependientes; reordenarlos cambia qué valor gana.
- **Estilos:** usar utilidades semánticas nuevas (`bg-canvas`, `bg-surface`, `bg-surface-2`, `border-line`, `text-ink`, `text-ink-2`, `text-ink-3`, `bg-accent`, `text-accent-ink`, `text-money`, `text-alert`, `bg-live`, `bg-shell`, `text-shell-ink`, `border-shell-line`). No confiar en nombres de Tailwind remapeados (`amber-*` es azul de marca). La paleta de `src/app/globals.css` **no se cambia** (CLAUDE.md §6); la migración de componentes existentes a las utilidades semánticas es deuda E4.1.
- **Tenant/gimnasio activo:** leer siempre de `CURRENT_TENANT` (`src/lib/tenant.ts`) o `ACTION_FITNESS_LOCATIONS` (`constants.ts`), nunca escribir el nombre del gimnasio a mano en componentes nuevos. `PLATFORM_NAME = "Nomiflex"`; el gimnasio activo es Action Fitness.
- **Accesibilidad:** los modales usan `useModalA11y` (`role="dialog"`, `aria-modal`, `aria-labelledby`, foco atrapado, cierre con Escape y devolución del foco); `ToastProvider` anuncia con región `aria-live`. Los botones de solo icono deben llevar `aria-label`.
- **Validación de entrada:** esquemas Zod en `src/lib/validations.ts` (`EmployeeSchema`, `WorkLogSchema`). Hoy `POST /api/work-logs` los aplica en servidor y los formularios de empleado/turno en cliente; el resto de endpoints usa validaciones manuales + `isRole`/`isShiftType` (`enum-guards.ts`, que validan `role` y `shiftType` contra los enums de Prisma y responden 400 en lugar del 500 de Prisma). Extender Zod a todos los `POST`/`PUT` es la convención objetivo (deuda E3.2). `@typescript-eslint/no-explicit-any` es **error** (`eslint.config.mjs`); el código tiene 0 usos de `any` (78 eliminados en `983381a`).
- **Manejo de errores:** usar `errorMessageOf`, `errorCodeOf` y `toUserErrorMessage(err, fallback?)` (`src/lib/user-error-message.ts`) en lugar de `catch (err: any)`; no exponer mensajes internos de Prisma/500. Las fechas del dominio aceptan `DateValue = string | Date` (`src/types/payroll.ts`) para compartir tipos entre servidor (Prisma) y cliente (JSON).
- **Manejo de fechas y horas:**
  - Fechas de turnos y rangos de quincena se normalizan y comparan en **UTC** (`Date.UTC(...)`) para evitar desfases de día.
  - "Hoy", mes/año en curso y valores por defecto de UI/exportación se calculan con `todayInColombia()` / `colombiaYearMonth()` (`src/lib/colombia-time.ts`, UTC−5 fijo), no con `toISOString()` ni `new Date().getMonth()`.
  - Las horas se normalizan internamente a 24h `"HH:mm"` con `normalizeTimeString()`; solo se formatean a 12h (`AM`/`PM`) en vistas/Excel (`formatTime12h`).
- **Auditoría:** toda modificación/eliminación de empleados y turnos usa `logAudit()` (`src/lib/audit.ts`) con `oldValues`/`newValues` e IP. (Los cierres/reaperturas/pagos de quincena aún no se auditan: deuda E2.6.)
- **Migraciones:** crear cambios con `npx prisma migrate dev --name <cambio>` y desplegar con `npx prisma migrate deploy`. No usar `prisma db push`.

## 3. Parámetros Legales y de Negocio Configurados

### 3.1 Fuente única por año (`src/lib/legal-parameters.ts`)

| Parámetro | 2026 | 2027 | Notas |
|---|---|---|---|
| SMMLV | `$1.750.905` | `$1.927.746` | 2027: acuerdo tripartito 15-12-2026 (+10,1 %). |
| Auxilio de transporte | `$249.095`/mes | `$294.254`/mes | Tarifa diaria = auxilio / 30 a 2 decimales. |
| Tope auxilio | `$3.501.810` (2 SMMLV) | `$3.855.492` | `transportThreshold = 2 * smmlv`. |
| Recargo dominical/festivo | `1.90x` | `1.90x` hasta 30-06-2027; `2.00x` desde 01-07-2027 | Ley 2466/2025 art. 14. Antes de 2026-07 se conserva `1.90x` por reproducibilidad. |

- `getLegalParameters(year)` devuelve `isOfficial: false` y usa el año conocido más cercano si no hay datos cargados. Las liquidaciones usan el año/fecha de su período para que los períodos pasados no cambien.
- `currentLegalYear()` usa la fecha de Colombia (UTC−5).

### 3.2 Constantes y reglas vigentes (`src/lib/constants.ts`, `src/lib/calculations.ts`)

- **Divisor mensual:** `210` horas/mes (`MONTHLY_HOURS_DIVISOR`, Ley 2101 / 42h semanales). Valor hora = `baseSalary / 210` redondeado a 4 decimales; los montos COP se redondean con `Math.round` al final.
- **Franja nocturna:** `19:00` a `06:00` (7:00 PM a 6:00 AM), recargo ordinario del `35 %` (`1.35x`).
- **Multiplicadores base:** ordinaria `1.00`; dominical/festivo `1.90x` (o `2.00x` desde 2027-07-01); hora extra diurna `1.25`; horas extra solo después de 8 horas ordinarias (480 min) y máximo legal de 2 h extra/día.
- **Turnos predefinidos (`EXACT_SHIFTS`):**
  - `AM`: `05:00`–`13:00` (8 h) en días hábiles; en sábado/domingo/festivo: `07:00`–`13:00` (6 h).
  - `PM`: `13:00`–`21:00` (8 h); en fin de semana/festivo solo bajo novedad/evento especial.
  - `INTERMEDIO`: `10:00`–`18:00` (8 h).
  - `PARTIDO`: `05:20`–`09:35` y `17:10`–`20:20` (7 h 25 m = `445/60` h); solo lunes a viernes (no sábado, domingo ni festivo).
  - `DESCANSO`: `00:00`–`00:00` (0 h).
- **Calendario de festivos:** `getColombianHolidays(year)` dinámico para cualquier año (fijos, Ley Emiliani y móviles de Pascua); `isColombianHolidayOrSunday()` y `isNextDayHolidayOrSunday()` para turnos que cruzan medianoche.
- **Salario base por rol para nuevos colaboradores:** `COACH_PRO` = `max($2.200.000, SMMLV del año)`; `COACH`/`ASEADOR`/`ASESOR` = `SMMLV del año` (`getBaseSalaryByRole`). En registro/esta fase solo se permiten `COACH` y `COACH_PRO` (`ASEADOR`/`ASESOR` en mantenimiento).
- **Sedes Action Fitness Barranquilla (`ACTION_FITNESS_LOCATIONS`):** `075` Plaza Campestre, `046` CC Viva, `062` Altos Prado, `077` Calle 77 (sembradas vía `ensureLocationsSeeded()`; sede por defecto `CC Viva`).
- **Liquidación:** IBC con piso legal proporcional del SMMLV; salud y pensión 4 % cada una; auxilio de transporte y conceptos no salariales (movilidad, monta, completar turno) excluidos del IBC. Nota: `computeSettlement` (desprendible) y `computePayrollRows` (tabla quincenal) coexisten separadas hasta E2.2.

## 4. Pruebas y Verificación

- `npm test` (Vitest): 14 archivos / 113 tests.
- `npm run typecheck`: 0 errores.
- `npm run lint`: 0 errores, 22 warnings (2026-12-17; principalmente `react-hooks/set-state-in-effect` y `react-hooks/exhaustive-deps`).
- **Snapshots de caracterización:** `src/components/__tests__/characterization.test.tsx` compara el HTML de `PaySlipModal`, `QuincenalPayrollView` y `WorkLogForm` con fecha congelada. Un cambio intencionado de UI/cálculo exige revisar el diff y regenerar con `npx vitest run -u src/components/__tests__`.

## 5. Git hooks (husky)

Un único `.husky/` en la raíz para todo el proyecto (frontend y, en las ramas que lo incluyen, `backend/`). Se activa con `npm install` en la raíz (script `prepare`); comprobar con `git config --get core.hooksPath` → `.husky/_`. Requiere Git for Windows completo (los hooks son scripts de `sh`; con MinGit fallan con code 127).

| Momento | Hook | Qué revisa | Si falla |
|---|---|---|---|
| `git commit` (antes del mensaje) | `pre-commit` | lint-staged sobre los archivos del commit. Frontend: `eslint --fix` (bloque `lint-staged` del `package.json` raíz). `backend/`: su propio bloque en `backend/package.json` (ESLint + Prettier) | No se crea el commit |
| `git commit` (después del mensaje) | `commit-msg` | Conventional Commits con título ≤ 100 caracteres (`commitlint.config.js`; `scope-case` desactivado para `HU-3.1`, `ADR-004`) | No se crea el commit |
| `git push` | `pre-push` | Frontend: `npm run lint`, `npm test`, `npm run build`. `backend/`: `lint`, `test` y `build` dentro de `backend/`. Solo la parte que cambia; los cambios de solo `.md` no se revisan | No se publica nada |

- Mensajes válidos: `feat(locations): ...`, `fix(HU-3.1): ...`, `docs: ...`. Tipos: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `build`, `ci`, `perf`, `style`, `revert`.
- `npm run build` en el pre-push necesita las variables de `.env` (`DATABASE_URL`, `DIRECT_URL`, `NEXTAUTH_*`), igual que en local.
- Si un commit toca `backend/`, hace falta `npm install` también dentro de `backend/`.
- `.husky/*` va con finales de línea LF (`.gitattributes`). `.husky/_` lo genera husky y no se sube.
- Saltarse los hooks (`--no-verify`) solo en una emergencia acordada; en ese caso ejecutar a mano lint, test y build.
- `backend/`, si está presente, queda fuera del ESLint, `tsconfig` y Vitest de la raíz: tiene sus propias configuraciones.
