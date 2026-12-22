# memory.md — Backend Nomiflex (NestJS)

Estado vivo del backend. Reglas de escritura en `backend/AGENTS.md` §0.

## Estado por historia

La tabla única de estado, responsable y dependencias está en `backend/docs/development/team-progress.md`.

## Decisiones

- **2026-12-18 — D-01..D-06** (aprobadas por el responsable): NestJS + TS independiente; API REST; código en `backend/`; Prisma 7 + PostgreSQL; multitenancy `Company` + `companyId`, 1 empresa por usuario, `SUPER_ADMIN` sin empresa; arquitectura modular por capas.
- **2026-12-18 — Rama** `feature/multi-tenant` creada en local desde `origin/develop` (dd24524), sin upstream. Nombre tomado de SB-01 (Sprint Backlog Sprint 1) y de la tarjeta HU-01.

- **2026-12-18 — Sin tarjeta HU-00:** no se crea ni se propone tarjeta en Trello. Pendiente de confirmar: la fundación técnica (scaffold, config, Prisma, errores, Swagger) entra como prerrequisito técnico de la primera HU (HU-01).
- **2026-12-18 — Base de datos:** se usa la BD PostgreSQL actual (la misma que usa la app Next). Consecuencias en "Pendientes".
- **2026-12-18 — Frontend:** ningún agente modifica el frontend; el responsable del backend no tiene permitido tocarlo.
- **2026-12-18 — HU-01 (análisis aprobado, 8 decisiones; detalle en `backend/docs/hu/HU-01.md` §1):** registro público con límite por IP; Company + ADMIN + sede en una transacción; contraseña ≥10 y PIN de 4 dígitos con bcrypt ≥12; NIT con DV módulo 11 obligatorio; `companyId` NULLABLE + FK en las 7 tablas; `SUPER_ADMIN` en HU-2.2; PostgreSQL local en Docker y Santiago decide las migraciones de HU-01; `/api/v1` + envelope `{ success, data, error }` + Vitest; correo duplicado → 409 específico (riesgo de enumeración aceptado).

- **2026-12-18 — HU-2.2 (análisis aprobado, D-1..D-13 en la opción recomendada; detalle en `backend/docs/hu/HU-2.2.md` §1):** 2FA TOTP (Google Authenticator) obligatorio para SUPER_ADMIN y ADMIN, reemplaza al PIN en registro y login (`securityPin` queda en BD, nulo en nuevos; actualizar RF-06 y `decisions.md` §4 es pendiente de documentación del equipo); login en dos pasos con `challengeToken` de 5 min y `POST /auth/login/2fa`; enrolamiento con token de 10 min; bootstrap del SUPER_ADMIN por CLI sin valores por defecto; 10 códigos de recuperación + reset de 2FA de ADMIN por SUPER_ADMIN (SUPER_ADMIN solo por CLI); 5 fallos/15 min por IP y cuenta con bloqueo de 15 min; access 15 min, refresh 7 días rotado (1 día SUPER_ADMIN); empresa inactiva sin login salvo SUPER_ADMIN; solo correo como identificador; contrato de `auth/*` publicado a HU-2.1 antes de implementar; refresh en cookie httpOnly y access en memoria; Trello pendiente; Coordinador en HU-04. `AGENTS.md` §2 y §6 actualizados.
- **2026-12-20 — ADR-004 aprobado:** historia de migraciones unificada (`0_`–`3_` del frontend + `4_…` del backend), `add_company_tenancy` sin `Location`, `Location` como en la base real sin FK, HU-3.1 sin migración propia; BD locales deben resetearse (ver pendiente 16).
- **2026-12-20 — Husky (decisión de Yesid Palacio, tooling sin HU):** git hooks instalados desde `backend/` (la raíz es del frontend y no se toca). pre-commit: lint-staged (ESLint `--fix` + Prettier sobre los `.ts` de `backend/` en el commit); commit-msg: commitlint con `config-conventional` y `scope-case` desactivado (scopes `HU-x`/`ADR-x` en mayúsculas); pre-push: `lint` + `test` + `build` si el push cambia `backend/` (sin `test:int`, necesita PostgreSQL). Los tres hooks no hacen nada en commits/pushes que no tocan `backend/`. Guía: `backend/docs/guias/husky-guia.md`.

## Decisiones pendientes (requieren aprobación del responsable)

1. ~~HU-00 con tarjeta~~ (resuelto: sin tarjeta).
2. *(Parcialmente resuelto por HU-2.2 D-11: refresh en cookie httpOnly y access en memoria; el backend sigue admitiendo NextAuth como BFF, ver HU-2.2 §2 B-17.)* Estrategia de tokens con el frontend: (a) frontend propio con access en memoria + refresh en cookie httpOnly, o (b) mantener NextAuth en el frontend como BFF que llama al backend. Lo decide/implementa el equipo de frontend; el backend sirve ambas. Ver `backend/docs/integracion-frontend.md`.
3. ~~Prefijo `/api/v1` y contrato `{ success, data, error }`~~ (resuelto en HU-01, decisión 7). ~~Pendiente `meta` en listas paginadas~~ (cerrado en HU-3.1, C-6: `meta` al lado de `data`; falta confirmarlo con el frontend).
4. Recurso de otra empresa: 404 (recomendado, no revela existencia) vs 403 (lo que dice `DOCS.md`).
5. Roles: ¿se añade "Coordinador" (Trello HU-04) o solo `SUPER_ADMIN`/`ADMIN`/`EMPLOYEE`? *(HU-2.2 D-13: se decide en HU-04; `@Roles()` extensible.)*
6. Tipo monetario en BD: `Decimal` vs enteros en pesos.
7. ~~Base de datos~~ (resuelto: BD actual). BD de desarrollo: Docker local (HU-01 decisión 6). Dueño de las migraciones sobre la BD compartida: propuesto en ADR-002 (pendiente de aprobación y de acuerdo con el equipo de frontend).
8. Despliegue del backend (Vercel serverless vs contenedor en Render/Railway/Fly): **aún sin decidir**. El diseño no debe depender de él (rate limit y cron detrás de un puerto). HU-2.2 propone `TRUST_PROXY` y el almacén de intentos de login en PostgreSQL (B-2, B-16).
9. Fórmula oficial de liquidación (E2.2, `docs/status/open-questions.md`) y dominical para salario fijo.
10. HU-11: asistente de chat (Trello) vs explicador de desprendibles (`develop`). HU-9.1: alertas persistentes (Trello) vs caché TTL (`develop`).
11. ~~Vitest vs Jest~~ (resuelto: Vitest, HU-01 decisión 7). Logger: propuesto `Logger` de Nest sin pino (HU-01 §2, A-4).
12. **Diseño técnico de HU-01** (`backend/docs/hu/HU-01.md` §2, decisiones A-1..A-17) y **ADR-001** (NestJS 12.7.2 ESM, TS 6.0.3, Prisma 7.10.1, versiones exactas) y **ADR-002** (migraciones sobre la BD compartida) en estado "Propuesta". Incluye: sede inicial con nombre y centro de costo del dueño (409 si el nombre ya existe por el único global de `Location.name` — superado por ADR-004: el nombre de sede es único por empresa y el registro ya no da ese 409), NIT de persona natural admitido, `taxRegime` como enum, backfill de Action Fitness diferido hasta conocer el NIT real.
13. `.gitignore` raíz: el diseño de HU-01 propone **no** modificarlo y usar `backend/.gitignore` con negaciones (probado). Además el `.gitignore` raíz ignora `*.sql` y no ignora `backend/node_modules`; ambos quedan cubiertos por `backend/.gitignore` (A-12).
14. **Diseño técnico de HU-2.2** (`backend/docs/hu/HU-2.2.md` §2, decisiones **B-1..B-22**) y **ADR-003** (`@nestjs/jwt` 12.0.5, `otplib` 13.6.0, `cookie-parser` 1.4.7, AES-256-GCM, intentos en PostgreSQL) en estado "Propuesta". Puntos que afectan a terceros: B-15 (no crear SUPER_ADMIN en la BD compartida hasta que el frontend regenere su cliente Prisma con el enum), B-20 (compartir el contrato con HU-2.1 antes de implementar), B-22 (cambios en `common/`, schema y rutas protegidas por defecto: avisar a Yesid). B-13 añadiría a AGENTS §6.3 la excepción de tablas/métodos de auth sin `companyId`.
15. **Diseño técnico de HU-3.1** (`backend/docs/hu/HU-3.1.md` §2, decisiones **C-1..C-9**, 2026-12-20) en estado "Propuesta". Puntos que afectan a terceros: C-1 (quitar el índice global `Location_name_key` con `DROP INDEX IF EXISTS`: única operación que borra algo, requiere aprobación explícita por D-07; cambia HU-01: sin 409 de nombre de sede en el registro), C-2 (reglas de sede unificadas en `common/domain/location-policy.ts`; cambia el contrato del registro), C-6 (`meta` al lado de `data` con cambio en el interceptor común; cerraría el pendiente 3, confirmar con frontend), C-9 (avisar a Yesid por cambios en `common/` y `schema.prisma`; compartir el contrato con HU-3.2). *(Revisado 2026-12-20 por ADR-004: HU-3.1 ya no tiene migración propia y C-1 queda absorbida por ADR-004; ver punto 16.)*
16. **ADR-004 — Reconciliación de migraciones con la base compartida** (`backend/docs/adr/ADR-004-reconciliacion-migraciones-bd-compartida.md`, 2026-12-20) en estado **Aceptada (2026-12-20)**, decisiones **R-1..R-9** (recomendada a en todas): R-1 copiar `1_`, `2_`, `3_` del frontend byte a byte (checksums en el ADR); R-2 migraciones del backend renombradas a `4_<timestamp>_<nombre>` (y las futuras de ambos equipos); R-3 borrar `20261217170000_add_ai_audit_cache`; R-4 `Location.companyId` como en la base real (`NOT NULL DEFAULT 'default'`) sin FK hasta el backfill (valorar entonces Action Fitness con `id = 'default'`); R-5 SQL normal sin `IF NOT EXISTS`; R-6 ajustes de HU-01 (`LocationNameTakenError`, test "RNF-05 nombre de sede") y `legacy-compat` en la misma tarea; R-7 quitar `Location` del script de backfill; R-8 **reset de `nomiflex_dev` (destructivo local, requiere confirmación explícita de Santiago)**, `nomiflex_test` se recrea con `test:int`; R-9 regla de coordinación con el frontend y solo un mensaje de WhatsApp (nada se escribe en la rama del frontend, decisión de Santiago). Sustituye los puntos 1 y 3 de ADR-002. Es el paso 0 de HU-3.1. Afecta a Yesid (schema y carpeta de migraciones: resetear sus BD locales al hacer pull). Pendiente fuera del ADR: verificación de solo lectura de `_prisma_migrations` en la base real con quien tenga las credenciales; `mustChangePassword` no lo usa aún el backend (revisar en HU-04).
17. *(Implementado en la rama `frontend` el 2026-12-22, commit `0afe4b5`, publicado en `origin/frontend`; aprobado por Santiago y por el equipo de frontend según Yesid. Queda pendiente el paso 3, ver abajo.)* **Estado al 2026-12-22:** un único `.husky/` en la raíz. **pre-commit:** lint-staged usa la configuración más cercana a cada archivo (raíz: `eslint --fix --no-warn-ignored` en `.ts/.tsx/.js/.jsx/.mjs/.cjs`; `backend/`: su bloque `lint-staged` con ESLint + Prettier y las herramientas de `backend/`); si el commit toca `backend/` sin sus dependencias instaladas, el hook avisa y falla. **commit-msg:** `commitlint.config.js` raíz (igual al del backend, `scope-case` desactivado) para todos los commits, título ≤100. **pre-push:** frontend (todo fuera de `backend/`) → `npm run lint` + `npm test` + `npm run build` (`next build`, necesita `.env`); `backend/` → `lint` + `test` + `build` dentro de `backend/` si la carpeta existe; los cambios de solo `.md` no se revisan (cambio respecto al hook actual del backend). Además se excluyó `backend/` del ESLint, el `tsconfig` y el Vitest de la raíz: sin eso, con `backend/` en el mismo árbol, `tsc` daba 449 errores y Vitest 4 suites rotas (también rompería el CI del frontend). Raíz con `.gitattributes` (`.husky/*` LF) y documentación en `docs/engineering/stack-and-conventions.md` §5. Verificado: mensaje inválido, título de 114 y `any` (frontend y backend) rechazados; commits válidos de frontend y mixto aceptados (Prettier formatea el archivo del backend); pre-push de frontend (lint 0 errores/22 warnings, 214/214, build ✅) y mixto (frontend 214/214 + backend 266/266, lint y build ✅); push real a `origin/frontend` con el hook. **Pendiente — paso 3:** cuando `0afe4b5` llegue a `feature/multi-tenant` (comprobar con `git merge-base --is-ancestor 0afe4b5 HEAD`), en ese mismo merge o justo después: quitar `prepare`, `husky` y `@commitlint/*` de `backend/package.json` (**conservar** su bloque `lint-staged`, que usa el hook raíz); borrar `backend/.husky/` y `backend/commitlint.config.js`; quitar `.husky/* text eol=lf` de `backend/.gitattributes`; `npm install` en `backend/` y en la raíz; comprobar `core.hooksPath` = `.husky/_`; commit de prueba que toque `backend/`; actualizar `husky-guia.md` y AGENTS §2 y §9. No antes (el backend se quedaría sin hooks) ni mucho después (con los dos `prepare` en la misma rama, cada `npm install` pisa el `core.hooksPath` del otro). Pendiente también: avisar al frontend (`git pull` + `npm install` en la raíz, Git for Windows completo, `.env` para el build, exclusión de `backend/`). **Propuesta original (2026-12-20):** hoy husky solo cubre `backend/` (commit `1a35ce8`). Git admite **un solo `core.hooksPath` por clon**: si el frontend instalara su propio husky en la raíz, cada `npm install` pisaría la configuración del otro. Propuesta: **un único `.husky/` en la raíz** cuyos hooks reparten el trabajo según los archivos del commit/push. Backend: lo actual (lint-staged con ESLint + Prettier; lint + test + build en pre-push). Frontend: lint-staged con su ESLint en `.ts/.tsx`; pre-push con lint + test + `tsc --noEmit` (o `next build`). Un solo `commitlint.config.js` en la raíz para todos. Cada parte conserva sus herramientas y versiones. Choca con la regla "el backend no modifica el frontend" (AGENTS §1 y §8.2), porque requiere el `package.json` raíz. Además, la raíz actualizada vive en `origin/frontend` (con `eslint.config.mjs` y ESLint 9; en `feature/multi-tenant` sigue `next lint`), así que debe implementarse en `frontend` o `develop`, con alguien del frontend. Pasos si se aprueba: (1) acordar reglas con el frontend; (2) husky, lint-staged y commitlint en el `package.json` raíz, `.husky/` raíz y `.husky/*` en LF en `.gitattributes` raíz; (3) en `feature/multi-tenant`, quitar `prepare`/husky de `backend/package.json` y borrar `backend/.husky/`, conservando el `lint-staged` del backend; (4) probar commits de backend, frontend y mixtos; (5) todos `npm install` y Git for Windows completo. Preguntas abiertas: ¿el frontend acepta Conventional Commits con título ≤100 (hoy falla un commit de Milton, de 127)?; ¿`tsc --noEmit` o `next build` en pre-push?; ¿rama `frontend` o `develop`, y quién del frontend acompaña?; ¿el commitlint raíz reemplaza al del backend? Detalle de lo actual: `backend/docs/guias/husky-guia.md`.

## Pendientes

- **HU-2.2 — 2FA con Google Authenticator (decidido por Santiago, 2026-12-18; aún no está en Trello):** el mecanismo "con Google" es **2FA TOTP (Google Authenticator)**, no reCAPTCHA ni OAuth. Obligatorio para `SUPER_ADMIN` y `ADMIN`; colaboradores sin 2FA. **Reemplaza al PIN en el login** (login = correo + contraseña + código TOTP). Abierto para el análisis de HU-2.2: choque con RF-06 (PIN obligatorio) y con HU-01 (el registro pide y guarda `securityPin`): decidir si el PIN se elimina, se conserva para otras acciones o queda en desuso; flujo de enrolamiento (QR) del ADMIN creado en HU-01; códigos de recuperación; cifrado del secreto TOTP en BD. Pendiente: añadirlo a las tarjetas de HU-2.2 (backend y frontend) en Trello; requiere cambios del frontend.

- **BD compartida con la app Next (decisión 2026-12-18):** las migraciones del backend deben ser **aditivas y compatibles hacia atrás** mientras la app actual siga escribiendo (p. ej. `companyId` nullable + backfill a Action Fitness, NOT NULL solo cuando la app vieja deje de escribir). Una sola fuente de migraciones sobre esa BD: hay que acordarlo con quien mantiene `prisma/migrations` de la raíz. Desarrollo y tests contra una BD local o rama de Neon, nunca contra producción.

- ~~`.gitignore` raíz: añadir excepción para `backend/.env.example`~~ — superado por A-12 (aprobado 2026-12-18): se usa `backend/.gitignore`; el `.gitignore` raíz no se toca.
- ~~Archivos de referencia del proyecto anterior (`agents.md`, `docs/agentes/`)~~ — eliminados el 2026-12-18 por decisión de Santiago Otalora.

- **HU-01 — `test:int` sin ejecutar:** 37 pruebas de integración escritas y omitidas (sin `TEST_DATABASE_URL`). Santiago debe crear `nomiflex_dev` y `nomiflex_test` en su PostgreSQL local y ejecutar `db:migrate`, `db:check` y `test:int` (ver HU-01 §3).
- **HU-01 — throttler:** almacenamiento en memoria y `req.ip` sin `trust proxy`; decidir almacén compartido y proxy con el despliegue (pendiente 8). Sin cambios por ahora.
- **HU-01 — backfill de Action Fitness:** `src/scripts/backfill-default-company.ts` creado, no ejecutado; faltan NIT y razón social reales y aprobación para la BD compartida.
- ~~**HU-01 — `AGENTS.md` §2** decía "BD de tests en Docker"~~ — corregido el 2026-12-18.

- **HU-2.2 — implementación terminada, pendientes:** (1) B-15: no ejecutar `bootstrap:super-admin` ni crear filas `SUPER_ADMIN` en la BD compartida hasta que el frontend regenere su cliente Prisma con el enum; el bootstrap solo se probó en `nomiflex_test`. (2) Avisar a Yesid (B-22): `common/`, `schema.prisma`, `app.module.ts` y rutas protegidas por defecto. (3) Actualizar RF-06 y `decisions.md` §4 (PIN → 2FA). (4) Añadir el 2FA a las tarjetas de Trello (backend y frontend). (5) Valores de producción de los secretos, `AUTH_COOKIE_*` y `TRUST_PROXY` con el despliegue. (6) Backfill de Action Fitness: sin él los usuarios heredados sin `companyId` no pueden iniciar sesión (B-18).

## Fuera de alcance

- Modificar la app Next.js de la raíz o el frontend.

## Bugs conocidos

- 2026-12-18 — **Riesgo aceptado (HU-01):** `npm audit` reporta 3 altas y 2 bajas en dependencias de herramientas (`prisma` CLI → `effect`; `@nestjs/cli` → `minimatch`), no en código de ejecución. Sin cambio de versiones; revisar al subir Prisma/Nest CLI.

(ninguno en el backend nuevo todavía; los de la implementación anterior están en `docs/audits/backend/2026-12-17-api-security-review.md`)

## Registro de cambios

### 2026-12-20 — build(—): husky, lint-staged y commitlint (git hooks del backend)
- **Archivos:** `backend/package.json` (script `prepare`, bloque `lint-staged`, 4 devDependencies), `backend/package-lock.json`, `backend/commitlint.config.js` (nuevo), `backend/.husky/pre-commit`, `commit-msg`, `pre-push` (nuevos), `backend/.gitattributes` (`.husky/*` en LF), `backend/docs/guias/husky-guia.md` (nuevo), `backend/AGENTS.md` (§2 y §9).
- **Qué:** `npm install` en `backend/` ejecuta `prepare` (`cd .. && husky backend/.husky`), que pone `core.hooksPath=backend/.husky/_` en el clon. Dependencias (versión exacta, motivo): `husky` 9.1.7 (instalar los hooks desde el repo), `lint-staged` 17.7.1 (revisar solo los archivos del commit), `@commitlint/cli` y `@commitlint/config-conventional` 21.3.0 (validar Conventional Commits, que el equipo ya usa).
- **Por qué:** decisión de Yesid Palacio (2026-12-20) para que lint, formato, convención de commits y el checklist de AGENTS §11 se cumplan automáticamente.
- **Impacto:** ninguno en endpoints, BD, contrato ni variables de entorno. Los hooks aplican a todo el clon de quien instale las dependencias del backend, pero cada hook sale sin hacer nada si el commit o push no toca `backend/` (frontend no afectado). Requiere **Git for Windows completo** (con `bash`): con MinGit, `npx`/`npm` fallan dentro del hook (code 127). Instalaciones de producción futuras: `HUSKY=0` o `npm ci --omit=dev --ignore-scripts`.
- **Verificación:** test ✅ (266/266) · lint ✅ · build ✅ · commitlint sobre los commits del equipo backend ✅ (solo falla un commit de frontend de Milton por título >100) · pruebas de hooks: mensaje inválido rechazado ✅, `any` bloqueado en pre-commit ✅, commit solo de frontend omitido ✅, pre-push con cambios en backend ejecuta lint/test/build ✅, sin cambios u borrado de rama omitido ✅.
- **Pendiente derivado:** Santiago debe hacer `npm install` en `backend/` tras el pull para activar los hooks; `src/config/env.validation.spec.ts` tiene formato Prettier pendiente (previo, se corregirá cuando alguien lo commitee); `prettier --check` marca todo en Windows por CRLF (`core.autocrlf=true`), no es un error del repo (en el índice todo es LF).

### 2026-12-20 — feat(HU-3.1): sedes y centros de costos (módulo `locations`)
- **Archivos:** `backend/src/modules/locations/**` (domain, application con 6 casos de uso, repositorio Prisma, DTOs, controller, módulo + specs); `backend/src/common/domain/location-policy.ts`, `common/presentation/paginated.ts`, `response-envelope.interceptor.ts` (+spec), `api-envelope.ts` (`ApiPaginatedResponse`); `backend/src/app.module.ts`; DTO del registro y su spec (`modules/companies/presentation/dto/`); `backend/test/locations.int-spec.ts`, `locations-tenancy.int-spec.ts`; `backend/docs/guias/HU-3.1-guia-estudio.md`.
- **Qué:** rutas `/api/v1/locations` (POST, GET lista paginada, GET `active` para ADMIN y EMPLOYEE, GET `:id`, PATCH `:id`, PATCH `:id/status`). `companyId` siempre del JWT; sede de otra empresa = 404; nombre y código únicos por empresa sin distinguir mayúsculas (409 `LOCATION_NAME_TAKEN` / `LOCATION_COST_CENTER_TAKEN`); no se puede desactivar la última sede activa (409 `LAST_ACTIVE_LOCATION`, con bloqueo de la fila de `Company` dentro de la transacción); `AuditLog` (`CREATE_/UPDATE_/ACTIVATE_/DEACTIVATE_LOCATION`) en la misma transacción. Sin DELETE. Listas paginadas devuelven `meta: { page, pageSize, total }` al lado de `data` (clase `Paginated` + interceptor). Registro de empresa: sede con `name` 2–80 y código con `_` permitido (C-2).
- **Por qué:** HU-3.1 (criterios 1–16), decisiones 1–8 y C-2..C-9 aprobadas el 2026-12-20; AGENTS §5 y §6.3.
- **Impacto:** endpoints nuevos y contrato `meta` (cierra el pendiente 3 de "Decisiones pendientes": `meta` en listas paginadas); cambio de contrato de HU-01 (nombre de sede de 81–100 caracteres pasa a 400). Sin migración, sin dependencias, sin variables de entorno. `common/` cambia: aviso a Yesid en `team-progress.md`.
- **Verificación:** test ✅ (265/265) · lint ✅ · build ✅ · `prisma validate` ✅ · `test:int` no ejecutado por el implementador (resetea la BD local): lo ejecuta el orquestador. Swagger sin revisar a mano.
- **Corrección Revisión 1:** `PATCH /locations/:id` con `name`/`costCenterCode` en `null` ahora da 400 (antes 500): `@ValidateIf` en vez de `@IsOptional` en `UpdateLocationRequestDto`; test 266/266 · lint ✅ · build ✅.
- **Pendiente derivado:** ejecutar `test:int` (incluye los 2 archivos nuevos); confirmar `meta` con el frontend (HU-3.2); revisar Swagger en `/api/docs`.
- **Verificación final (orquestador, 2026-12-20):** test 266/266 ✅ · lint ✅ · build ✅ · test:int ✅ 115/115 (13 archivos, ejecutado por el orquestador el 2026-12-20 con el consentimiento escrito de Santiago). Revisión 2: APROBADO.

### 2026-12-20 — refactor(ADR-004): reconciliación de migraciones con la base compartida
- **Archivos:** `backend/prisma/migrations/1_locations_and_ai_cache/`, `2_worklog_extra_day/`, `3_user_must_change_password/` (nuevas, copia byte a byte de `origin/frontend`); `4_20261218120000_add_company_tenancy/` (renombrada y reescrita sin `Location`); `4_20261218150000_add_auth_two_factor/` (renombrada); `20261217170000_add_ai_audit_cache/` (borrada); `backend/prisma/schema.prisma`; `backend/src/modules/companies/domain/company-errors.ts`, `.../domain/company-registration.repository.ts`, `.../infrastructure/prisma-company-registration.repository.ts` y su `.spec.ts`, `.../application/register-company.use-case.spec.ts`, `.../presentation/companies.controller.ts`; `backend/src/scripts/backfill-default-company.ts`; `backend/test/companies-register.int-spec.ts`, `backend/test/legacy-compat.int-spec.ts`; `backend/AGENTS.md` (§1.2 D-07, §4 conv. 12, §6.3); `backend/memory.md`; `backend/docs/development/history-log.md`, `santiago-progress.md`.
- **Qué:** la carpeta de migraciones contiene la historia real completa (checksums SHA-256 de `0_`–`3_` verificados contra el ADR); las del backend pasan a `4_<timestamp>_<nombre>`; `schema.prisma` alineado (Location con `companyId String @default("default")` sin FK, `isActive`, únicos por empresa; `User.mustChangePassword`; `WorkLog.isExtraDay`; `Company` sin `locations`) con comentario de que Location sigue el formato del frontend y no se cambia sin coordinar; HU-01 pierde `LocationNameTakenError` (el 409 por nombre de sede); el test de sede repetida pasa a "dos empresas con la misma sede -> 201 y 201"; `legacy-compat` ajustado; el backfill ya no incluye `Location`.
- **Por qué:** ADR-004 R-1..R-9: las migraciones del backend chocaban con las de la base real (AiAuditCache y Location.companyId ya existían).
- **Impacto:** BD/migraciones (sin cambios en endpoints salvo que registrar con una sede repetida de otra empresa ya no da 409). Toda BD local creada con las migraciones viejas debe resetearse (las de Santiago ya se resetearon el 2026-12-20). Nada se escribió en la rama del frontend ni se aplicó nada en la base real. Dependencias: ninguna.
- **Verificación:** test ✅ (201/201) · lint ✅ · build ✅ · `prisma validate` ✅ · simulación `nomiflex_sim` (4 migraciones del frontend + sede 'default' + `migrate deploy`): solo se aplicaron las dos `4_`, `migrate status` al día, `db:check` sin diferencias, sede 'default' intacta, el frontend sigue pudiendo insertar sedes ✅ (BD borrada). Reset de `nomiflex_dev` y `nomiflex_test` confirmado por Santiago en su propio mensaje y ejecutado por el orquestador: `migrate status` al día ✅, `db:check` sin diferencias ✅, `npm run test:int` 97/97 ✅ (11 archivos). Revisión del backend-revisor: código y SQL aprobados.
- **Pendiente derivado:** Yesid resetea sus BD locales al hacer pull; verificación de solo lectura de `_prisma_migrations` en la base real; enviar el WhatsApp de ADR-004 §7; backfill de Location/Action Fitness; `mustChangePassword` en HU-04.

### 2026-12-19 — refactor(HU-2.2): contador de intentos con Prisma normal (sin SQL crudo)
- **Archivos:** `backend/src/modules/auth/infrastructure/prisma-login-attempts.repository.ts`, `backend/src/modules/auth/infrastructure/prisma-login-attempts.repository.spec.ts` (nuevo), `backend/docs/guias/HU-2.2-guia-estudio.md`, `backend/docs/hu/HU-2.2.md`.
- **Qué:** `bump` pasa de `$queryRaw` (INSERT ... ON CONFLICT) a `findUnique` + `upsert`/`update` con `failures: { increment: 1 }` y un `update` final que bloquea y reinicia a 0. Mismo comportamiento y contrato.
- **Por qué:** `AGENTS.md` §3.4 (código legible para equipo junior; Prisma normal antes que SQL crudo).
- **Impacto:** ninguno en endpoints, BD ni variables. Carrera residual aceptada: dos peticiones justo al crear la fila o al vencer la ventana pueden dejar el contador en 1 (como mucho un fallo menos contado).
- **Verificación:** test ✅ (202/202) · test:int ✅ (96/96) · lint ✅ · build ✅.
- **Pendiente derivado:** ninguno.

### 2026-12-18 — fix(HU-2.2): correcciones de la Revisión 1 (secretos de ejemplo en producción, contrato anti-replay)
- **Archivos:** `backend/src/config/env.validation.ts`, `backend/src/config/env.validation.spec.ts`, `backend/docs/hu/HU-2.2.md`.
- **Qué:** con `NODE_ENV=production` se rechazan los secretos JWT con prefijo `cambia-esto` y la clave TOTP de ceros (valores de `.env.example`); documentado el anti-replay TOTP (30 s) en el contrato; §2 de refresh alineado con la desviación 1.
- **Por qué:** hallazgos menores 1-3 de la Revisión 1.
- **Impacto:** solo arranque en producción con secretos de ejemplo falla; sin cambios de rutas ni respuestas; development/test sin cambios.
- **Verificación:** test ✅ 195/195 · lint ✅ · build ✅ (test:int no ejecutado: no afectado).
- **Pendiente derivado:** ninguno.

### 2026-12-18 — feat(HU-2.2): módulo auth (login en dos pasos, 2FA TOTP, sesiones rotadas, guards globales)
- **Archivos:** `backend/src/modules/auth/**`, `backend/src/common/{domain,application,infrastructure,presentation}/**` (role, actor, password-policy, `PasswordHasher.compare`, `PasswordHasherModule`, decoradores `@Public/@Roles/@CurrentActor`, errores y filtro con 401/403/404/429 y `Retry-After`), `backend/src/app.module.ts`, `backend/src/app.setup.ts`, `backend/src/scripts/{cli,bootstrap-super-admin,reset-super-admin-2fa}.ts`, `backend/test/**` (ver `backend/docs/hu/HU-2.2.md` §3).
- **Qué:** `POST /auth/login`, `/auth/login/2fa`, `/auth/2fa/setup`, `/auth/2fa/verify-setup`, `/auth/refresh`, `/auth/logout`, `/auth/logout-all`, `GET /auth/me`, `/auth/2fa/recovery-codes`, `/auth/2fa/reset`, `/auth/users/:userId/2fa/reset`. ADMIN/SUPER_ADMIN con 2FA TOTP (Google Authenticator) obligatorio, secreto cifrado AES-256-GCM, anti-replay, 10 códigos de recuperación; access JWT 15 min, refresh opaco rotado con detección de reuso en cookie httpOnly; guard JWT global (todo protegido salvo `@Public()`) y `RolesGuard`; bloqueo de 15 min tras 5 fallos por cuenta o 20 por IP (tabla `AuthRateLimit`); bootstrap del SUPER_ADMIN y reset de su 2FA por CLI; auditoría de eventos de auth.
- **Por qué:** HU-2.2 (criterios 1-30, D-1..D-13, B-1..B-22 con B-3 en 20 por IP); cierra SEC-01 y SEC-03 y parte de SEC-04.
- **Impacto:** contrato HTTP publicado en el §2; todas las rutas pasan a estar protegidas por defecto (`/health` y `/companies/register` son `@Public()`); `main.ts`/`app.setup.ts` usan cookie-parser y `trust proxy`; usuarios heredados sin `companyId` no entran (B-18).
- **Verificación:** test ✅ 192/192 · test:int ✅ 96/96 · lint ✅ · build ✅ · db:check ✅.
- **Pendiente derivado:** B-15 (bootstrap no ejecutado en la BD compartida), avisar a Yesid (B-22), RF-06 y `decisions.md` §4, tarjetas de Trello, secretos de producción.

### 2026-12-18 — feat(HU-2.2): migración aditiva 20261218150000_add_auth_two_factor
- **Archivos:** `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261218150000_add_auth_two_factor/migration.sql`.
- **Qué:** `UserRole` + `SUPER_ADMIN`; `User` + `tokenVersion`, `totpSecretEncrypted`, `totpEnabledAt`, `totpLastUsedStep`; tablas `RefreshToken`, `RecoveryCode` (FK `ON DELETE CASCADE`) y `AuthRateLimit` (sin `companyId`, B-13). Sin `DROP`, sin `UPDATE` de datos, `securityPin` intacto.
- **Por qué:** sesiones revocables, 2FA y bloqueo por intentos compartido entre instancias (ADR-003).
- **Impacto:** aplicada a `nomiflex_dev` (`npm run db:migrate`) y a `nomiflex_test` (reset de `test:int`); `db:check` sin diferencias. `ALTER TYPE ... ADD VALUE` no es reversible. La app Next (BD compartida) no conoce `SUPER_ADMIN`: no crear filas con ese rol en la BD compartida hasta coordinar (B-15).
- **Verificación:** test:int ✅ (`legacy-compat`: INSERT estilo Next y cascada) · db:check ✅.
- **Pendiente derivado:** copiar la migración a la raíz cuando el equipo de frontend regenere su cliente (ADR-002 §3).

### 2026-12-18 — build(HU-2.2): dependencias nuevas (versión exacta)
- **Archivos:** `backend/package.json`, `backend/package-lock.json`.
- **Qué:** `@nestjs/jwt` 12.0.5 (firmar y verificar JWT HS256), `otplib` 13.6.0 (TOTP RFC 6238, anti-replay con `afterTimeStep`), `cookie-parser` 1.4.7 (leer la cookie httpOnly del refresh), `@types/cookie-parser` 1.4.10 (dev). Scripts npm `bootstrap:super-admin` y `reset-2fa:super-admin`.
- **Por qué:** ADR-003 / B-1.
- **Impacto:** ninguna otra dependencia (el cifrado usa `node:crypto`; el almacén de intentos es PostgreSQL, no Redis).
- **Verificación:** test ✅ · lint ✅ · build ✅.
- **Pendiente derivado:** ninguno.

### 2026-12-18 — chore(HU-2.2): variables de entorno de autenticación
- **Archivos:** `backend/src/config/env.validation.ts` (+spec), `backend/.env.example`, `backend/test/setup-env.ts`, `backend/eslint.config.mjs`.
- **Qué:** `JWT_ACCESS_SECRET`, `JWT_MFA_SECRET` (≥ 32 caracteres y distintos), `TOTP_ENCRYPTION_KEY` (base64 de 32 bytes), `TOTP_ENCRYPTION_KEY_VERSION` (1), `AUTH_COOKIE_SECURE` (true; false prohibido en producción), `AUTH_COOKIE_SAMESITE` (`lax`; `none` exige Secure), `TRUST_PROXY` (0-5). La app no arranca sin los tres secretos. ESLint prohíbe `@nestjs/jwt`, `otplib`, `cookie-parser` y `crypto` en `domain/` y `application/`.
- **Por qué:** ADR-003; evitar secretos por defecto (SEC-01).
- **Impacto:** `backend/.env` local ya tiene valores de desarrollo generados al azar; el despliegue debe definir los suyos. Perder `TOTP_ENCRYPTION_KEY` obliga a reinscribir el 2FA de todos.
- **Verificación:** test ✅ (spec de entorno) · lint ✅.
- **Pendiente derivado:** valores de producción y `TRUST_PROXY` con la decisión de despliegue (pendiente 8).

### 2026-12-18 — refactor(HU-01): registro sin PIN y rutas públicas explícitas (D-1)
- **Archivos:** `backend/src/modules/companies/**` (DTO, caso de uso, puerto, repositorio, módulo, controller), `backend/src/modules/health/presentation/health.controller.ts`, specs y `backend/test/{companies-register.int-spec,helpers/register-payload}.ts`.
- **Qué:** `admin.pin` desaparece del registro (enviarlo → 400); no se hashea ni se guarda `securityPin` (queda NULL); `@Public()` en `POST /companies/register` y `GET /health`; `CompaniesModule` ya no declara `PasswordHasher` (lo da `PasswordHasherModule`); la política de contraseña pasa a `common/domain/password-policy.ts`.
- **Por qué:** decisión D-1 de HU-2.2 y guard global.
- **Impacto:** contrato de registro sin `pin` (publicado a HU-2.1); el hasher se llama una vez.
- **Verificación:** test ✅ · test:int ✅ (`companies-register`, `rate-limit`).
- **Pendiente derivado:** actualizar el ejemplo de HU-01 §2 si se reutiliza.

### 2026-12-18 — test(HU-01): rate-limit.int-spec fija RATE_LIMIT_ENABLED antes de importar AppModule
- **Archivos:** `backend/test/rate-limit.int-spec.ts`.
- **Qué:** `vi.hoisted` pone `RATE_LIMIT_ENABLED='true'` antes de los imports; se quita la asignación del `beforeAll`.
- **Por qué:** `ConfigModule.forRoot` copia `process.env` al importar AppModule, así que la asignación tardía no tenía efecto y el 6.º registro devolvía 201.
- **Impacto:** solo pruebas; ninguno en producción.
- **Verificación:** test ✅ 61/61 · test:int ✅ 37/37 (BD local nomiflex_test) · lint ✅ · build ✅.
- **Pendiente derivado:** ninguno.

### 2026-12-18 — docs(—): `backend/memory2.md` con reportes diarios de uso de IA
- **Archivos:** `backend/memory2.md`.
- **Qué:** reporte diario de uso de IA con la plantilla del equipo (7 secciones), aparte de `memory.md`. Primer reporte: Santiago, 2026-12-18.
- **Por qué:** pedido de Santiago; `memory.md` se mantiene como registro técnico para los agentes.
- **Impacto:** ninguno.
- **Verificación:** no aplica.
- **Pendiente derivado:** completar "Tiempo ahorrado".

### 2026-12-18 — docs(HU-01): revisión 2 aprobada y AGENTS §2 sin Docker
- **Archivos:** `backend/docs/hu/HU-01.md`, `backend/AGENTS.md`.
- **Qué:** revisión 2 APROBADO (código); `AGENTS.md` §2 y convención 12 ya no mencionan Docker.
- **Por qué:** cierre de la revisión de HU-01; decisión de no usar Docker.
- **Impacto:** ninguno en código.
- **Verificación:** test ✅ 61/61 · lint ✅ · build ✅ · prisma validate ✅ · test:int ⚠️ 37 omitidas.
- **Pendiente derivado:** ejecutar test:int con BD local; commit y push; mover tarjeta en Trello.

### 2026-12-18 — docs(—): regla de pull al iniciar y push al terminar
- **Archivos:** `backend/docs/development/README.md`, `backend/docs/development/session-start.md`, `backend/AGENTS.md`, `.claude/agents/backend-implementador.md`.
- **Qué:** tras identificar al integrante, `git pull --ff-only origin feature/multi-tenant` antes de modificar nada; al terminar, commit y push con confirmación y pull previo. Divergencia o conflicto ⇒ detenerse y preguntar.
- **Por qué:** decisión de Santiago para evitar conflictos entre los dos integrantes.
- **Impacto:** ninguno en código. La rama aún no está publicada, así que el pull no aplica hasta el primer push.
- **Verificación:** no aplica (documentación).
- **Pendiente derivado:** primer push de `feature/multi-tenant`.

### 2026-12-18 — fix(HU-01): correcciones de la Revisión 1
- **Archivos:** `backend/src/modules/companies/presentation/dto/register-company.request.dto.ts` (+ `.spec.ts`), `.../infrastructure/prisma-company-registration.repository.spec.ts`, `.../presentation/companies.controller.spec.ts`, `backend/src/common/presentation/all-exceptions.filter.ts` (+ spec), `backend/test/companies-register.int-spec.ts`, `backend/docs/hu/HU-01.md` §3.
- **Qué:** secciones `company`/`admin`/`location` obligatorias y objeto (antes: `{}` daba 500), contraseña limitada a 72 bytes, log del 500 sin mensaje de error, 23 pruebas unitarias nuevas.
- **Por qué:** hallazgos 1, 4, 5 y 6 de la Revisión 1 (CA-2).
- **Impacto:** contrato: `{}` o sección omitida → 400 "Datos inválidos: …" en español. Sin cambios de BD ni de variables.
- **Verificación:** test ✅ 61/61 · test:int ⚠️ 37 omitidas (sin BD) · lint ✅ · build ✅ · prisma validate ✅.
- **Pendiente derivado:** ejecutar la integración localmente; segunda revisión.

### 2026-12-18 — feat(HU-01): fundación NestJS + módulo companies (registro de empresa)
- **Archivos:** todo `backend/` según `backend/docs/hu/HU-01.md` §3.
- **Qué:** `POST /api/v1/companies/register` (Company + ADMIN + sede en una transacción, NIT módulo 11, 409 por NIT/correo/sede, 5 req/15 min por IP), `GET /api/v1/health`, `/api/docs`, envelope, filtro, validación de entorno, lint de capas, schema con `Company` y `companyId` en 7 tablas.
- **Por qué:** CA-1..CA-6 de HU-01 y fundación aprobada (ADR-001, ADR-002).
- **Impacto:** BD: migración aditiva `20261218120000_add_company_tenancy` creada, **no aplicada**. Variables nuevas: `NODE_ENV`, `PORT`, `DATABASE_URL`, `DIRECT_URL`, `TEST_DATABASE_URL`, `CORS_ORIGINS`, `SWAGGER_ENABLED`, `RATE_LIMIT_ENABLED`. Dependencias: las de la tabla de HU-01 §2 (versiones exactas, motivos allí): Nest 12.7.2 (framework ESM), config/swagger/throttler, Prisma 7.10.1 + adapter-pg (D-04), class-validator/transformer (DTO y entorno), helmet, bcryptjs, vitest/vite/unplugin-swc/@swc/core/supertest (pruebas), eslint/typescript-eslint/prettier (calidad), dotenv (CLI y global-setup). Ninguna adicional.
- **Verificación:** test ✅ 38/38 (primera entrega) · test:int ⚠️ omitidas · lint ✅ · build ✅ · arranque manual sin BD correcto.
- **Pendiente derivado:** ver Pendientes (integración, throttler, backfill, `@Public()` en HU-2.2).

### 2026-12-18 — docs(HU-01): desviación — sin Docker (orden de Santiago)
- **Archivos:** `backend/docs/hu/HU-01.md` §3, `backend/.env.example`, `backend/package.json`.
- **Qué:** sin `docker-compose.yml` ni uso de Docker; BD por variables de entorno. Sustituye A-14 y la decisión 6 "Local (Docker)".
- **Por qué:** ninguna HU menciona Docker; instrucción de Santiago Otalora.
- **Impacto:** ninguna migración ejecutada; la integración se omite sin `TEST_DATABASE_URL`.
- **Verificación:** no aplica.
- **Pendiente derivado:** crear las BD locales y ejecutar la integración.

### 2026-12-18 — docs(—): sistema de seguimiento para dos integrantes
- **Archivos:** `backend/docs/development/{README,session-start,team-progress,santiago-progress,yesid-progress,history-log}.md`, `.claude/settings.json`, `.claude/agents/*.md`, `backend/AGENTS.md`, `backend/memory.md`.
- **Qué:** identificación del integrante al iniciar sesión (hook SessionStart), seguimiento individual y del equipo, procedimiento de Trello, reglas de Git compartido; agentes adaptados.
- **Por qué:** Fase 3 — trabajo coordinado de Santiago y Yesid sin perder contexto.
- **Impacto:** ninguno en código, BD ni frontend. El hook se ejecuta en cada sesión de este repo (no imprime nada si no existe `backend/`).
- **Verificación:** comando del hook probado; `settings.json` válido.
- **Pendiente derivado:** publicar la rama para que Yesid acceda; decisiones de Trello pendientes.

### 2026-12-18 — docs(HU-00): preparación del sistema multiagente
- **Archivos:** `backend/AGENTS.md`, `backend/memory.md`, `backend/docs/hu/README.md`, `backend/docs/plan-fase-2.md`, `backend/docs/integracion-frontend.md`, `.claude/agents/backend-arquitecto.md`, `.claude/agents/backend-analista.md`, `.claude/agents/backend-implementador.md`, `.claude/agents/backend-revisor.md`.
- **Qué:** guía arquitectónica del backend, definición de los 4 agentes, plantilla de expedientes, plan de fase 2 e integración con frontend.
- **Por qué:** Fase 2 — preparar el desarrollo multiagente antes de implementar.
- **Impacto:** ninguno en código, BD ni frontend.
- **Verificación:** no aplica (sin código).
- **Pendiente derivado:** aprobar decisiones pendientes 1–11.
