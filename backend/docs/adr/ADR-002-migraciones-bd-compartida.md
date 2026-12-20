# ADR-002 — Migraciones del backend sobre la BD compartida con la app Next

- **Estado:** Aceptada (Santiago Otalora, 2026-12-18); pendiente comunicar al equipo de frontend
- **Fecha:** 2026-12-18
- **HU:** HU-01
- **Nota 2026-12-20:** ADR-004 (Aceptada 2026-12-20) reemplaza los puntos 1 y 3 (historia completa con las migraciones `1_`–`3_` del frontend y nueva regla de coordinación).
- **Relacionado:** D-04, D-07 (`backend/AGENTS.md` §1.2); `backend/memory.md` → Pendientes (BD compartida); `backend/docs/hu/HU-01.md` §2

## Contexto
- D-04: el backend tiene su propio `backend/prisma/` (schema y migraciones). D-07: usa la misma BD PostgreSQL que la app Next mientras conviven,
  con migraciones solo aditivas.
- Prisma registra las migraciones aplicadas en una única tabla `_prisma_migrations` (nombre de carpeta + checksum SHA-256 del `migration.sql`).
- La raíz tiene, en `origin/integration/frontend-to-develop`, `0_init` y `20261217170000_add_ai_audit_cache`; `develop` no tiene carpeta de migraciones.
  No se sabe si la BD real tiene historial en `_prisma_migrations` o se creó con `db push`.
- `core.autocrlf=true` en la máquina del responsable: un CRLF cambiaría el checksum. El `.gitignore` raíz ignora `*.sql`.

## Decisión
1. `backend/prisma/migrations` empieza con **copias byte a byte** (mismo nombre de carpeta, LF) de `0_init` y `20261217170000_add_ai_audit_cache`.
   El historial del backend es un superconjunto del de la raíz. `backend/.gitattributes` fija `eol=lf` para los `.sql` y `backend/.gitignore`
   re-incluye `prisma/migrations/**/migration.sql`.
2. Las migraciones nuevas del backend son **aditivas** (tablas, columnas nullable, índices, FK). `SET NOT NULL`, `DROP` y cambios de únicos
   existentes solo cuando la app Next deje de escribir, en una migración aparte y aprobada.
3. Desde la aprobación de este ADR, **`backend/prisma/migrations` es la única fuente de migraciones nuevas para la BD compartida**. Un cambio
   que necesite la app Next se crea en el backend y se copia byte a byte a la raíz (o al revés); nunca dos migraciones distintas para el mismo cambio.
4. Antes del primer despliegue en la BD compartida (con aprobación explícita y solo lectura): `prisma migrate status` y
   `prisma migrate diff --from-config-datasource --to-migrations prisma/migrations`.
   - Historial presente con los mismos checksums → nada que hacer.
   - Sin historial pero con esquema igual a esas dos migraciones → *baseline* con `prisma migrate resolve --applied <nombre>` para cada una.
   - Esquema distinto → detenerse y escalar.
5. `prisma migrate dev` solo contra PostgreSQL local (Docker), nunca contra la BD compartida, desde ninguna de las dos carpetas.
6. Los datos (backfill de `companyId`) no van en migraciones: se hacen con scripts explícitos, idempotentes y con confirmación.

## Alternativas consideradas
- **Dos historiales independientes en la misma tabla** sin copiar las migraciones de la raíz: el backend no podría recrear la BD desde cero
  en Docker y `migrate status` mostraría migraciones "desconocidas" en ambos lados.
- **Baseline sintético** (una sola migración `0_baseline` del backend con todo el esquema actual + `migrate resolve`): funciona, pero crea
  un nombre distinto para el mismo esquema y obliga a un `resolve` manual en cada BD; la copia byte a byte evita ambos problemas.
- **Esquemas PostgreSQL separados:** contradice D-07 (se usa la BD y las tablas actuales).

## Consecuencias
- El equipo de frontend debe conocer y aceptar la regla 3 (proceso compartido).
- El CI de la raíz no cambia (usa su propia BD efímera y no lee `backend/`).
- Cada nueva migración de la raíz que aparezca mientras conviven debe copiarse al backend antes de crear la siguiente del backend.
