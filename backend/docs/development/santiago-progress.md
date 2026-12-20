# Progreso — Santiago Otalora

- Trello: `santiagootalora5` · Git: `Otalora010`
- Primera sesión registrada: 2026-12-18
- Última sesión: 2026-12-20 (cerrada: ADR-004 migraciones compatibles con la base real; HU-3.1 lista para Done salvo Trello; commits bf9c861 y 8b59e88). Próximo: mover HU-3.1 en Trello, mensajes al frontend, elegir siguiente HU

## Historia actual

### ADR-004 — Reconciliación de migraciones (tarea técnica, paso 0 de HU-3.1)
- Fecha: 2026-12-20 · Fase: implementación hecha, verificación local pendiente de un paso.
- Hecho: copiadas `1_`, `2_`, `3_` del frontend (checksums OK); borrada `20261217170000_add_ai_audit_cache`; propias renombradas a `4_…`; `add_company_tenancy` reescrita sin Location; schema alineado; ajustes de HU-01, legacy-compat y backfill; notas en AGENTS.md y memory.md.
- Pruebas: test 201/201 ✅ · lint ✅ · build ✅ · simulación nomiflex_sim ✅ · integración 97/97 en BD desechable ✅.
- Verificación final: reset de nomiflex_dev confirmado por Santiago; migrate status al día, db:check sin diferencias, test:int 97/97. Revisión APROBADA (correcciones de documentación). Commit bf9c861 publicado.
- Commits: ninguno.

### HU-3.1 — Sedes y centros de costos
- Estado Trello: In Progress (mover a mano: la cuenta MCP es de Maryuris) · Fase: lista para Done (Revisión 2 APROBADA)
- Inicio: 2026-12-19 (cancelada ese día) · Retomada: 2026-12-20 · Última actualización: 2026-12-20
- Expediente: backend/docs/hu/HU-3.1.md (§3 escrito) · Guía: backend/docs/guias/HU-3.1-guia-estudio.md
- Funcionalidades: módulo `locations` (crear, listar paginado, listar activas para EMPLOYEE, detalle, editar, activar/desactivar con regla de última sede activa y bloqueo de fila), AuditLog atómico, `Paginated`/`meta`, reglas de sede unificadas (`location-policy`).
- Archivos: ver §3 del expediente.
- Pruebas: test 266/266 ✅ · lint ✅ · build ✅ · prisma validate ✅ · db:check ✅ · test:int 115/115 ✅ (13 archivos) — 2026-12-20.
- Revisiones: 1 — CAMBIOS NECESARIOS (null en PATCH → 500) · 2 — APROBADO — 2026-12-20
- Pendiente: revisar Swagger a mano; confirmar `meta` y contrato con frontend (HU-3.2); mover la tarjeta en Trello (Review → Done con tu confirmación).
- Commits: `8b59e88` — feat(HU-3.1): gestión de sedes y centros de costos (publicado 2026-12-20).
- Próximo paso recomendado: commit y push; mover Trello a mano.

### HU-2.2 — Autenticación y seguridad Super Admin
- Estado Trello: Done (verificado 2026-12-20) · Fase: Done
- Inicio: 2026-12-18 · Última actualización: 2026-12-18
- Expediente: backend/docs/hu/HU-2.2.md (§3 escrito)
- Decisión previa: 2FA con Google Authenticator para SUPER_ADMIN y ADMIN, reemplaza al PIN en el login.
- Funcionalidades implementadas: módulo `auth` (login en dos pasos, enrolamiento TOTP con QR/clave manual, códigos de recuperación, refresh rotado en cookie httpOnly con detección de reuso, logout y logout-all, `me`, step-up, reset de 2FA propio y por SUPER_ADMIN), guard JWT global con `@Public()` y `RolesGuard`, bloqueo por cuenta (5) e IP (20) en PostgreSQL, auditoría, scripts `bootstrap:super-admin` y `reset-2fa:super-admin`; HU-01 sin PIN.
- Archivos creados/modificados: ver §3 del expediente (`backend/src/modules/auth/**`, `common/`, `scripts/`, `prisma/`, `test/`).
- Commits: ninguno todavía.
- Pruebas: test 192/192 ✅ · test:int 96/96 ✅ (nomiflex_test) · lint ✅ · build ✅ · db:check ✅ — 2026-12-18. Migración 20261218150000 aplicada a nomiflex_dev.
- Correcciones de la Revisión 1 (2026-12-18): 3 hallazgos menores resueltos (secretos de ejemplo rechazados en producción, anti-replay TOTP en el contrato, §2 de refresh); test 195/195 · lint ✅ · build ✅. Sin commit.
- Refactor 2026-12-19 (pedido por Santiago, AGENTS §3.4): contador de intentos con Prisma normal en vez de SQL crudo; spec unitario nuevo; test 202/202 · test:int 96/96 · lint ✅ · build ✅. Sin commit.
- Problemas encontrados: ninguno bloqueante (8 desviaciones menores documentadas en el §3).
- Pendientes: revisión; B-15 (no crear SUPER_ADMIN en la BD compartida); avisar a Yesid (B-22); RF-06 y decisions.md §4; tarjetas de Trello con el 2FA; secretos y `TRUST_PROXY` de producción; backfill de Action Fitness.
- Próximo paso recomendado: lanzar backend-revisor sobre HU-2.2; después commit y push con confirmación (pull previo).

### HU-01 — Registro de empresa (lista para Done; solo falta Trello)
- Estado Trello: Done (verificado 2026-12-20) · Fase: Done (pendiente: NIT real del backfill)
- Inicio: 2026-12-18 · Última actualización: 2026-12-18
- Expediente: backend/docs/hu/HU-01.md
- Alcance acordado: incluye la fundación técnica del backend NestJS (sin tarjeta propia).
- Funcionalidades implementadas: fundación (config, Prisma 7, envelope, filtro, Swagger, health, throttler, lint de capas) y `POST /api/v1/companies/register` completo; migración de tenancy creada (no aplicada); backfill creado (no ejecutado).
- Archivos creados/modificados: backend/docs/hu/HU-01.md y todo backend/ (ver §3 del expediente)
- Commits: `bb22d39` — feat(HU-01): backend NestJS por capas y registro de empresa multitenant (publicado en `origin/feature/multi-tenant`, 2026-12-18)
- Pruebas: test 61/61 ✅ · lint ✅ · build ✅ · test:int 37/37 ✅ (BD local nomiflex_test, 4 archivos) · db:migrate (3 migraciones en nomiflex_dev) y db:check sin diferencias (orquestador) — 2026-12-18; corregido rate-limit.int-spec (RATE_LIMIT_ENABLED vía vi.hoisted)
- Revisiones: 1 — CAMBIOS NECESARIOS — 2026-12-18 (2 bloqueantes: validación de secciones omitidas → 500; documentación §3/memory sin escribir) · 2 — APROBADO (código) — 2026-12-18 · 3 — APROBADO (corrección rate-limit int-spec; test:int 37/37) — 2026-12-18
- Problemas encontrados: acceso de Trello de la cuenta propia al tablero Nomiflex.
- Correcciones de la Revisión 1 aplicadas (secciones obligatorias, 72 bytes, log del 500, specs de DTO/repositorio/controller, §3 y memory.md escritos); Revisión 2 APROBADA (código).
- Pendientes: NIT real para backfill; mover tarjeta en Trello (In Progress → Review → Done con confirmación).
- Próximo paso recomendado: resolver acceso de Trello para mover HU-01 (In Progress → Review → Done con confirmación); conseguir NIT real para el backfill.

## Historias trabajadas

(ninguna)

<!-- Plantilla por historia:
### <HU> — <título>
- Estado Trello: <lista> · Fase: <análisis|diseño|implementación|revisión|correcciones|Done>
- Inicio: AAAA-MM-DD · Última actualización: AAAA-MM-DD
- Expediente: backend/docs/hu/<HU>.md
- Funcionalidades implementadas:
- Archivos creados/modificados:
- Commits: <hash — mensaje>
- Pruebas: <comando — resultado — fecha>
- Revisiones: <n — APROBADO|CAMBIOS NECESARIOS — fecha>
- Problemas encontrados:
- Pendientes:
- Próximo paso recomendado:
-->

## Trabajo fuera de historias

- 2026-12-18 — Preparación (Fases 0–3): análisis del proyecto, creación local de `feature/multi-tenant`, adaptación de los 4 agentes, guía `backend/AGENTS.md`, plan e integración con frontend, sistema de seguimiento. Sin commit.

## Pendientes personales

- ~~Publicar `feature/multi-tenant`~~ — publicada el 2026-12-18.
