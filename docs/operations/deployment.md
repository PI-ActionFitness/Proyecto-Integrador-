> **Migración documental (2026-12-17):** contenido trasladado desde `nomiflex-docs /nomiflex-cerebro-docs/operacion-despliegue.md`. La fecha y referencia de verificación del documento original se conservan como contexto histórico; no considerar sus métricas ni su estado como revalidados contra el HEAD actual. Consultar [estado actual](../status/current-status.md) y reauditar antes de tomar decisiones de implementación.

# Operación y despliegue — Nomiflex

> Estado verificado al **2026-12-17** (`frontend` @ `53fb943`; `origin/frontend` en el mismo commit).

## Requisitos

- Node.js 24 (CI) y npm.
- PostgreSQL accesible (Supabase/Neon o Postgres 17 en CI).
- Cliente PostgreSQL `pg_dump` y `psql` para respaldos/restauraciones.
- Variables de entorno configuradas.

## Variables de entorno (`.env.example`)

No documentar valores reales:

- `DATABASE_URL`: conexión PostgreSQL usada por Prisma en runtime (pooler; p. ej. puerto 6543 con `pgbouncer=true`).
- `DIRECT_URL`: conexión directa (puerto 5432); usada por `prisma.config.ts`, migraciones, `prisma generate` (`postinstall`) y CI.
- `NEXTAUTH_SECRET`: secreto de firma/verificación de sesiones NextAuth.
- `NEXTAUTH_URL`: URL canónica de la aplicación.
- `NODE_ENV`: entorno de ejecución.
- `RESET_DEMO_CONFIRM`: confirmación exigida por `reset-demo-guard.ts` para ejecutar `db:reset-demo` en entornos no productivos (el guard bloquea en producción).

> `NEXT_PUBLIC_ADMIN_PIN` ya no aparece en `.env.example` ni se usa en `src/`.

Configurar secretos desde el proveedor de hosting. Nunca subir `.env` con valores reales. Revisar/rotar el `.env` real si hubo exposición (deuda I10).

## Instalación local

```bash
npm install                   # ejecuta postinstall -> prisma generate (requiere DIRECT_URL)
npx prisma migrate dev        # o migrate deploy en entorno existente; nunca db push
npm run dev
```

Comandos disponibles:

- `npm run dev`: servidor de desarrollo.
- `npm run build`: build de producción + typecheck (`next build`).
- `npm run start`: servidor de producción.
- `npm run typecheck`: `tsc --noEmit` (0 errores).
- `npm run lint`: ESLint 9 (0 errores, 22 warnings al 2026-12-17).
- `npm run test`: Vitest (14 archivos / 113 tests).
- `npm run db:reset-demo`: limpieza destructiva demo; protegida por `reset-demo-guard.ts` (bloquea en producción y exige `RESET_DEMO_CONFIRM`).
- `npm run backup` / `npm run restore`: respaldo/restauración Bash con `pg_dump`/`psql` (hay `.ps1` equivalentes).

## Base de datos y migraciones

- Migración versionada inicial: `prisma/migrations/0_init` (registrada en la base real; resuelve E0.2/I3).
- `prisma.config.ts` usa `DIRECT_URL` como datasource.
- Cliente Prisma 7 generado en `src/generated/prisma` (no editar a mano).
- Flujo obligatorio: `npx prisma migrate dev --name <cambio>` en desarrollo y `npx prisma migrate deploy` en despliegue. **Nunca `prisma db push`**.
- CI (`.github/workflows/ci.yml`, Node 24) en push a `main`/`develop`/`frontend` y PR: `npm ci`, typecheck, lint, test, `migrate deploy` sobre PostgreSQL 17 de servicio y `prisma migrate diff --source-config-datasource --to-schema ... --exit-code`.

## Respaldo y restauración

Scripts disponibles:

- `scripts/backup-db.sh`
- `scripts/restore-db.sh`
- `scripts/backup-db.ps1`
- `scripts/restore-db.ps1`

Los respaldos deben almacenarse fuera del servidor local, preferiblemente cifrados y con retención definida. La carpeta `backups/` es una ubicación local, no una política de recuperación.

Antes de restaurar:

1. Confirmar el entorno correcto (nunca restaurar sobre producción sin ventana aprobada).
2. Hacer respaldo reciente del estado actual.
3. Detener escrituras de la aplicación.
4. Ejecutar restauración.
5. Verificar integridad y ejecutar pruebas mínimas.
6. Reanudar operación y monitorear.

## Preparación de despliegue

- Configurar `DATABASE_URL`, `DIRECT_URL`, `NEXTAUTH_SECRET` y `NEXTAUTH_URL`.
- Ejecutar `npm run lint`, `npm run typecheck`, `npm run test` y `npm run build`.
- Ejecutar `npx prisma migrate deploy` (migración aprobada; el CI valida que migraciones y `schema.prisma` coincidan).
- Verificar login, registro, turnos, exportaciones y cierre de período.
- Confirmar que no se ejecuta `reset-demo` ni se expone `DOCS`/datos sensibles.

## Riesgos operativos y pendientes

- Los scripts de restauración pueden sobrescribir datos.
- No existe retención automática de respaldos ni respaldo fuera de host por defecto.
- No existe entorno de staging definido en el repositorio ni prueba automática de restauración.
- El rate limiting es en memoria por instancia (`Map` en `src/proxy.ts`), no compartido en serverless (E1.4).
- La siembra automática de usuarios demo en `auth.ts` está activa si la tabla `User` está vacía (E1.1: eliminar en producción).
- No existe monitoreo/health check documentado (RNF pendiente).
- Pendiente actualizar en base los salarios mínimos 2027 a `$1.927.746` desde 2027-01-01 (acción en la app, no código).
