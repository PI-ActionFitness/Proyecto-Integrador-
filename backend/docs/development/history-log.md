# Registro histórico del backend

Más reciente arriba. Solo se añaden entradas; nunca se editan ni borran.
Formato: `AAAA-MM-DD HH:MM (America/Bogota) — <Integrante> — <tipo> — <HU|—> — <descripción>`
Tipos: `sesión`, `trello`, `análisis`, `diseño`, `implementación`, `revisión`, `pruebas`, `git`, `decisión`, `setup`.

- 2026-12-18 — Santiago Otalora — decisión — HU-2.2 — La verificación "con Google" será 2FA con Google Authenticator (TOTP), obligatoria para SUPER_ADMIN y ADMIN, y reemplaza al PIN en el login. Choque con RF-06 y con el PIN de HU-01 queda para el análisis. No está aún en Trello.
- 2026-12-18 — Santiago Otalora — revisión — HU-01 — Revisión 3: APROBADO (corrección rate-limit int-spec; test 61/61, test:int 37/37, lint y build ✅). HU-01 cumple Done salvo Trello; pendiente derivado: NIT real del backfill.
- 2026-12-18 — Santiago Otalora — pruebas — HU-01 — BD local (PostgreSQL 17): creadas nomiflex_dev y nomiflex_test; db:migrate aplicó 3 migraciones (incl. add_company_tenancy) en dev; db:check sin diferencias. test:int (reset de nomiflex_test autorizado por Santiago): 36/37 ✅, falla rate-limit.int-spec (6.º registro → 201 en vez de 429). Causa: ConfigModule.forRoot toma process.env al importar AppModule, antes de que el beforeAll ponga RATE_LIMIT_ENABLED=true (setup-env lo deja en false). Bug de la prueba, no del código de producción.
- 2026-12-18 — Santiago Otalora — setup — — — PostgreSQL local: contraseña de `postgres` restablecida y pg_hba.conf devuelto a scram-sha-256 (la copia .bak había quedado en trust). backend/.env creado (ignorado por git).
- 2026-12-18 — Santiago Otalora — decisión — — — El protocolo de inicio solo se activa si el usuario dice que es del backend; el resto del equipo (frontend) trabaja con normalidad. Actualizados `session-start.md`, README §2 y `AGENTS.md` §10.
- 2026-12-18 — Santiago Otalora — sesión — — — Inicio de sesión (Santiago). Pull sin cambios. Inconsistencia: `santiago-progress.md` dice "Commits: ninguno" pero existe `bb22d39`. Trello MCP no conectado en esta sesión.
- 2026-12-18 — Santiago Otalora — git — HU-01 — Commit de todo el trabajo del día en `feature/multi-tenant` y primer push a `origin` (autorizado por Santiago). Sin pull previo: la rama no existía en el remoto y `origin/develop` seguía en dd24524.
- 2026-12-18 — Santiago Otalora — setup — — — Reporte diario de uso de IA creado en `backend/memory2.md` (plantilla del equipo).
- 2026-12-18 — Santiago Otalora — revisión — HU-01 — Revisión 2: APROBADO (código). Pendiente para Done: test:int con BD local, commit/push, Trello. `AGENTS.md` §2 actualizado sin Docker.
- 2026-12-18 — Santiago Otalora — revisión — HU-01 — Correcciones de la revisión 1 verificadas por el orquestador (61/61 unit, lint, build, prisma validate; §3 y memory.md escritos). Se lanza revisión 2.
- 2026-12-18 — Santiago Otalora — decisión — — — Regla: pull `--ff-only` tras identificar al integrante y push al terminar (con confirmación).
- 2026-12-18 — Santiago Otalora — implementación — HU-01 — Correcciones de la Revisión 1: secciones obligatorias en el DTO (400 en vez de 500), 72 bytes, log del 500 sin mensaje, specs del DTO/repositorio/controller, §3 y memory.md escritos. test 61/61, lint, build y prisma validate en verde; test:int omitido (sin BD).
- 2026-12-18 — Santiago Otalora — revisión — HU-01 — Revisión 1: CAMBIOS NECESARIOS. Bloqueantes: cuerpo sin secciones → 500 (CA-2); §3 y memory.md sin documentar pese a lo reportado por el implementador (verificado por el orquestador). Guardada en §4 del expediente.
- 2026-12-18 — Santiago Otalora — decisión — HU-2.2 — Registrada propuesta: login con mecanismo de Google además del PIN (reCAPTCHA u OAuth, por confirmar). No está en Trello; no afecta a HU-01.
- 2026-12-18 — Santiago Otalora — revisión — HU-01 — Se lanza backend-revisor (revisión 1) por decisión de Santiago, sin BD de integración.
- 2026-12-18 — Santiago Otalora — pruebas — HU-01 — Orquestador verifica en `feature/multi-tenant`: `npm test` 38/38 ✅, `lint` ✅, `build` ✅, `test:int` 30 omitidas (sin BD de pruebas). Sin docker-compose; `.env.example` y migraciones no ignoradas por Git.
- 2026-12-18 — Santiago Otalora — setup — — — Eliminados los agentes viejos de RiwiTV sin seguimiento en la raíz: `agents.md` y `docs/agentes/{analista,implementador,revisor}.md` (a petición de Santiago). Los vigentes son `.claude/agents/backend-*.md` y `backend/AGENTS.md`.
- 2026-12-18 — Santiago Otalora — decisión — HU-01 — No usar Docker: ninguna HU lo menciona. Revoca la parte Docker de la decisión 6 y A-14; BD solo por variables de entorno. Comunicado al implementador.
- 2026-12-18 — Santiago Otalora — pruebas — HU-01 — test 38/38, lint y build en verde; test:int omitido (sin TEST_DATABASE_URL); arranque y health/docs comprobados a mano. Sin migraciones aplicadas.
- 2026-12-18 — Santiago Otalora — implementación — HU-01 — backend-implementador creó la fundación y el módulo companies en backend/ (ver §3 del expediente). Desviación registrada: sin Docker (sustituye A-14 y decisión 6) por orden de Santiago; antes de esa orden solo se arrancó Docker Desktop y se hizo docker ps.
- 2026-12-18 — Santiago Otalora — decisión — HU-01 — Diseño técnico aprobado sin cambios (A-1..A-17); ADR-001 y ADR-002 aceptados. Se lanza backend-implementador.
- 2026-12-18 — Santiago Otalora — diseño — HU-01 — backend-arquitecto escribió §2 (fundación NestJS 12 ESM + Prisma 7.10.1, módulos health y companies, Company + companyId nullable en 7 tablas, migración aditiva, plan de pruebas por CA) y propuso ADR-001 y ADR-002; 17 decisiones (A-1..A-17) pendientes de aprobación.
- 2026-12-18 — Santiago Otalora — git — HU-01 — Cambio accidental a la rama `Backend` detectado; sin cambios en archivos versionados. Se volvió a `feature/multi-tenant` (dd24524) con `git switch`; archivos sin seguimiento intactos.
- 2026-12-18 — Santiago Otalora — decisión — HU-01 — Análisis aprobado con 8 decisiones (ver expediente §1); correo duplicado con mensaje específico (riesgo aceptado). Se lanza backend-arquitecto.
- 2026-12-18 — Santiago Otalora — trello — HU-01 — Tras reconectar: la cuenta sigue siendo `santiagootalora5`, pero sigue sin acceso al tablero, a la tarjeta ni al espacio de trabajo de Nomiflex (solo ve "Mi tablero de Trello"). Tarjeta sin mover.
- 2026-12-18 — Santiago Otalora — análisis — HU-01 — backend-analista entregó el análisis (copia de tarjeta; Trello no verificable). Guardado en §1 del expediente. 12 decisiones abiertas; pendiente de aprobación.
- 2026-12-18 — Santiago Otalora — análisis — HU-01 — Inicio de HU-01 por decisión de Santiago; expediente creado con copia de la tarjeta; se lanza backend-analista.
- 2026-12-18 — Santiago Otalora — trello — HU-01 — NO movida a In Progress: la cuenta `santiagootalora5` conectada al MCP no tiene acceso al tablero Nomiflex (board/card "not found").

- 2026-12-18 — Santiago Otalora — decisión — — — Trello: iniciar HU mueve la tarjeta directo a `In Progress`; `Review` al terminar implementación; escribir en Trello solo con la cuenta propia del integrante.
- 2026-12-18 — Santiago Otalora — sesión — — — Inicio de sesión identificado como Santiago Otalora. Trello conectado como Maryuris Aragón → solo lectura; Santiago va a conectar su cuenta.
- 2026-12-18 — Santiago Otalora — setup — — — Sistema de seguimiento creado (`backend/docs/development/`), agentes adaptados a dos integrantes, hook `SessionStart` en `.claude/settings.json`.
- 2026-12-18 — Santiago Otalora — setup — — — Rama `feature/multi-tenant` creada en local desde `origin/develop` (dd24524); agentes y guía del backend creados (sin commit).
- 2026-12-18 — Santiago Otalora — decisión — — — D-01..D-08 registradas en `backend/AGENTS.md` (NestJS, `backend/`, Prisma 7, Company+companyId, capas, BD actual, no tocar frontend).

- 2026-12-18 — Santiago Otalora — pruebas — HU-01 — test:int ejecutado contra BD local: corregido rate-limit.int-spec (RATE_LIMIT_ENABLED con vi.hoisted). test 61/61, test:int 37/37, lint y build OK. Sin commit.
