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

## Decisiones pendientes (requieren aprobación del responsable)

1. ~~HU-00 con tarjeta~~ (resuelto: sin tarjeta).
2. *(Parcialmente resuelto por HU-2.2 D-11: refresh en cookie httpOnly y access en memoria; el backend sigue admitiendo NextAuth como BFF, ver HU-2.2 §2 B-17.)* Estrategia de tokens con el frontend: (a) frontend propio con access en memoria + refresh en cookie httpOnly, o (b) mantener NextAuth en el frontend como BFF que llama al backend. Lo decide/implementa el equipo de frontend; el backend sirve ambas. Ver `backend/docs/integracion-frontend.md`.
3. ~~Prefijo `/api/v1` y contrato `{ success, data, error }`~~ (resuelto en HU-01, decisión 7). Sigue pendiente: `meta` en listas paginadas.
4. Recurso de otra empresa: 404 (recomendado, no revela existencia) vs 403 (lo que dice `DOCS.md`).
5. Roles: ¿se añade "Coordinador" (Trello HU-04) o solo `SUPER_ADMIN`/`ADMIN`/`EMPLOYEE`? *(HU-2.2 D-13: se decide en HU-04; `@Roles()` extensible.)*
6. Tipo monetario en BD: `Decimal` vs enteros en pesos.
7. ~~Base de datos~~ (resuelto: BD actual). BD de desarrollo: Docker local (HU-01 decisión 6). Dueño de las migraciones sobre la BD compartida: propuesto en ADR-002 (pendiente de aprobación y de acuerdo con el equipo de frontend).
8. Despliegue del backend (Vercel serverless vs contenedor en Render/Railway/Fly): **aún sin decidir**. El diseño no debe depender de él (rate limit y cron detrás de un puerto). HU-2.2 propone `TRUST_PROXY` y el almacén de intentos de login en PostgreSQL (B-2, B-16).
9. Fórmula oficial de liquidación (E2.2, `docs/status/open-questions.md`) y dominical para salario fijo.
10. HU-11: asistente de chat (Trello) vs explicador de desprendibles (`develop`). HU-9.1: alertas persistentes (Trello) vs caché TTL (`develop`).
11. ~~Vitest vs Jest~~ (resuelto: Vitest, HU-01 decisión 7). Logger: propuesto `Logger` de Nest sin pino (HU-01 §2, A-4).
12. **Diseño técnico de HU-01** (`backend/docs/hu/HU-01.md` §2, decisiones A-1..A-17) y **ADR-001** (NestJS 12.7.2 ESM, TS 6.0.3, Prisma 7.10.1, versiones exactas) y **ADR-002** (migraciones sobre la BD compartida) en estado "Propuesta". Incluye: sede inicial con nombre y centro de costo del dueño (409 si el nombre ya existe por el único global de `Location.name`), NIT de persona natural admitido, `taxRegime` como enum, backfill de Action Fitness diferido hasta conocer el NIT real.
13. `.gitignore` raíz: el diseño de HU-01 propone **no** modificarlo y usar `backend/.gitignore` con negaciones (probado). Además el `.gitignore` raíz ignora `*.sql` y no ignora `backend/node_modules`; ambos quedan cubiertos por `backend/.gitignore` (A-12).
14. **Diseño técnico de HU-2.2** (`backend/docs/hu/HU-2.2.md` §2, decisiones **B-1..B-22**) y **ADR-003** (`@nestjs/jwt` 12.0.5, `otplib` 13.6.0, `cookie-parser` 1.4.7, AES-256-GCM, intentos en PostgreSQL) en estado "Propuesta". Puntos que afectan a terceros: B-15 (no crear SUPER_ADMIN en la BD compartida hasta que el frontend regenere su cliente Prisma con el enum), B-20 (compartir el contrato con HU-2.1 antes de implementar), B-22 (cambios en `common/`, schema y rutas protegidas por defecto: avisar a Yesid). B-13 añadiría a AGENTS §6.3 la excepción de tablas/métodos de auth sin `companyId`.

## Pendientes

- **HU-2.2 — 2FA con Google Authenticator (decidido por Santiago, 2026-12-18; aún no está en Trello):** el mecanismo "con Google" es **2FA TOTP (Google Authenticator)**, no reCAPTCHA ni OAuth. Obligatorio para `SUPER_ADMIN` y `ADMIN`; colaboradores sin 2FA. **Reemplaza al PIN en el login** (login = correo + contraseña + código TOTP). Abierto para el análisis de HU-2.2: choque con RF-06 (PIN obligatorio) y con HU-01 (el registro pide y guarda `securityPin`): decidir si el PIN se elimina, se conserva para otras acciones o queda en desuso; flujo de enrolamiento (QR) del ADMIN creado en HU-01; códigos de recuperación; cifrado del secreto TOTP en BD. Pendiente: añadirlo a las tarjetas de HU-2.2 (backend y frontend) en Trello; requiere cambios del frontend.

- **BD compartida con la app Next (decisión 2026-12-18):** las migraciones del backend deben ser **aditivas y compatibles hacia atrás** mientras la app actual siga escribiendo (p. ej. `companyId` nullable + backfill a Action Fitness, NOT NULL solo cuando la app vieja deje de escribir). Una sola fuente de migraciones sobre esa BD: hay que acordarlo con quien mantiene `prisma/migrations` de la raíz. Desarrollo y tests contra una BD local o rama de Neon, nunca contra producción.

- ~~`.gitignore` raíz: añadir excepción para `backend/.env.example`~~ — superado por A-12 (aprobado 2026-12-18): se usa `backend/.gitignore`; el `.gitignore` raíz no se toca.
- ~~Archivos de referencia del proyecto anterior (`agents.md`, `docs/agentes/`)~~ — eliminados el 2026-12-18 por decisión de Santiago Otalora.

- **HU-01 — `test:int` sin ejecutar:** 37 pruebas de integración escritas y omitidas (sin `TEST_DATABASE_URL`). Santiago debe crear `nomiflex_dev` y `nomiflex_test` en su PostgreSQL local y ejecutar `db:migrate`, `db:check` y `test:int` (ver HU-01 §3).
- **HU-01 — throttler:** almacenamiento en memoria y `req.ip` sin `trust proxy`; decidir almacén compartido y proxy con el despliegue (pendiente 8). Sin cambios por ahora.
- **HU-01 — backfill de Action Fitness:** `src/scripts/backfill-default-company.ts` creado, no ejecutado; faltan NIT y razón social reales y aprobación para la BD compartida.
- ~~**HU-01 — `AGENTS.md` §2** decía "BD de tests en Docker"~~ — corregido el 2026-12-18.

## Fuera de alcance

- Modificar la app Next.js de la raíz o el frontend.

## Bugs conocidos

- 2026-12-18 — **Riesgo aceptado (HU-01):** `npm audit` reporta 3 altas y 2 bajas en dependencias de herramientas (`prisma` CLI → `effect`; `@nestjs/cli` → `minimatch`), no en código de ejecución. Sin cambio de versiones; revisar al subir Prisma/Nest CLI.

(ninguno en el backend nuevo todavía; los de la implementación anterior están en `docs/audits/backend/2026-12-17-api-security-review.md`)

## Registro de cambios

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
