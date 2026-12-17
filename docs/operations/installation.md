> **Migración documental (2026-12-17):** contenido trasladado desde `nomiflex-docs /nomiflex-cerebro-docs/instalacion-desarrollo.md`. La fecha y referencia de verificación del documento original se conservan como contexto histórico; no considerar sus métricas ni su estado como revalidados contra el HEAD actual. Consultar [estado actual](../status/current-status.md) y reauditar antes de tomar decisiones de implementación.

# Instalación y desarrollo local — Nomiflex

> Estado verificado al **2026-12-17** (`frontend` @ `53fb943`). Repositorio de código: `nomina-action-fitness`.

## Requisitos previos

- **Node.js 24** (versión usada en CI) y npm.
- PostgreSQL accesible (Supabase/Neon o local).
- Herramientas `pg_dump` y `psql` si se probarán respaldos/restauraciones.
- Variables de entorno válidas (ver abajo).

## Configuración

Crear un archivo `.env` local sin compartirlo ni subirlo al repositorio. Variables de `.env.example`:

- `DATABASE_URL`: conexión PostgreSQL usada por Prisma en ejecución (pooler, p. ej. puerto 6543 con `pgbouncer=true`).
- `DIRECT_URL`: conexión directa (puerto 5432); la requieren `prisma generate` (`postinstall`), `prisma.config.ts`, migraciones y CI.
- `NEXTAUTH_URL`: URL canónica de la aplicación.
- `NEXTAUTH_SECRET`: secreto de firma de sesiones NextAuth.

> `NEXT_PUBLIC_ADMIN_PIN` ya no aparece en `.env.example` ni se usa en `src/`.
> `npm ci` falla si no existe `DIRECT_URL` porque `postinstall` ejecuta `prisma generate`.

Instalación y arranque:

```bash
npm install
npx prisma migrate dev     # desarrollo: aplica/crea migraciones versionadas (NO usar db push)
npm run dev
```

Si solo se desplegará o sincronizará un entorno existente:

```bash
npx prisma generate
npx prisma migrate deploy
npm run dev
```

## Scripts npm

| Script | Comando |
|---|---|
| `dev` | `next dev` |
| `build` | `next build` |
| `start` | `next start` |
| `lint` | `eslint .` |
| `typecheck` | `tsc --noEmit` |
| `test` | `vitest run` |
| `postinstall` | `prisma generate` |
| `db:reset-demo` | `npx tsx prisma/reset-demo.ts` (protegido por `reset-demo-guard.ts`) |
| `backup` / `restore` | `bash scripts/backup-db.sh` / `restore-db.sh` (hay equivalentes `.ps1`) |

## Flujo diario

```bash
git pull
# cambios...
npm run lint
npm run typecheck
npm run test
npm run build
```

Rama activa del proyecto: `frontend` (origen en `origin/frontend`). No integrar cambios de `develop`/`ai-integration-po` sin revisión (deuda E0.1).

## Estructura esencial

- `src/app`: páginas App Router (landing, login, register, dashboard, admin) y Route Handlers (`api/`, 17 route handlers).
- `src/proxy.ts`: protección de rutas/roles estilo middleware de Next 16 (reemplaza `middleware.ts`) + rate limit en memoria.
- `src/components`: módulos por carpeta funcional (`shell`, `payslip`, `payroll`, `worklog`, `admin`) + componentes raíz.
- `src/hooks`: `useAdminConsolidated.ts`, `useModalA11y.ts`.
- `src/lib`: dominio, cálculos, Prisma, auth, validaciones, auditoría, exportaciones y utilidades (`colombia-time`, `legal-parameters`, `enum-guards`, `user-error-message`, `tenant`, `seed-locations`, `payroll-period-utils`).
- `src/types`: `admin.ts`, `payroll.ts`, `next-auth.d.ts`.
- `src/generated/prisma`: cliente Prisma generado (no editar a mano).
- `prisma/schema.prisma`, `prisma/migrations/0_init/`, `prisma/seed.ts`, `prisma/reset-demo.ts`, `prisma/reset-demo-guard.ts`.
- `scripts/`: backup/restore DB en `.sh` y `.ps1`.
- `docs/`: `ESTADO-ACTUAL.md`, baseline, auditoría visual, diseño, arquitectura y archivo histórico.
- `.github/workflows/ci.yml`: CI.

## Convenciones rápidas

- Código, tipos, archivos y endpoints en inglés; mensajes UI/errores/reportes en español.
- Exportaciones con nombre; barriles `index.ts` e imports desde `@/components/<carpeta>`.
- Validar entradas con Zod (`src/lib/validations.ts`) y `isRole`/`isShiftType` para enums.
- Forzar identidad de empleado desde la sesión para `EMPLOYEE`; revalidar rol en cada endpoint administrativo.
- Fechas de turnos/quincenas en UTC; "hoy" y año legal con `colombia-time.ts` (UTC−5).
- Usar utilidades semánticas de Tailwind (`bg-canvas`, `text-ink`, `bg-accent`, etc.) y `CURRENT_TENANT`; la paleta de `globals.css` no se cambia.
- Cero `any` (`@typescript-eslint/no-explicit-any` es error); usar `errorMessageOf`/`toUserErrorMessage`.
- Migraciones: `npx prisma migrate dev --name <cambio>` y `npx prisma migrate deploy`; nunca `db push`.

## Comandos de datos

- `npx prisma generate`: genera el cliente en `src/generated/prisma`.
- `npx prisma migrate dev` / `npx prisma migrate deploy`: aplicar migraciones versionadas.
- `npm run db:reset-demo`: limpieza destructiva de datos demo; el guard bloquea en producción y exige `RESET_DEMO_CONFIRM`. Usar solo en entorno aislado.
- `npm run backup` / `npm run restore`: respaldo/restauración PostgreSQL con `pg_dump`/`psql`.
