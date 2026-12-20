# memory2.md — Reportes diarios de uso de IA (backend Nomiflex)

Un reporte por día y por integrante, el más reciente arriba, con la estructura de la plantilla del equipo. El registro técnico sigue en `memory.md`.

---

# Reporte Diario de Uso de IA — Santiago Otalora (Backend)
**Fecha:** 2026-12-20
**Herramienta:** Claude Code (CLI) con agentes propios (`.claude/agents/`)
**Modelo usado:** Claude Opus 5.5 (sesión principal / orquestador) y agentes analista, arquitecto, implementador y revisor

---

## 1. Tareas del día (Scrum)
- [x] Inicio de sesión: pull, lectura de Trello (solo lectura, cuenta de Maryuris) y registros; HU-01 y HU-2.2 ya están en Done en Trello
- [x] HU-3.1 retomada con la tarjeta de Trello leída → análisis nuevo (decisiones 1–8) aprobado
- [x] Conflicto de migraciones backend ↔ base real (frontend) detectado y resuelto: ADR-004 (R-1..R-9) → implementación → revisión → commit `bf9c861`
- [x] HU-3.1 Sedes y centros de costos: diseño (C-2..C-9) → implementación → revisión 1 (1 bloqueante) → corrección → revisión 2 **APROBADO** (test 266/266, test:int 115/115) → commit `8b59e88`
- [x] Guía de estudio de HU-3.1 y aviso a Yesid en `team-progress.md`
- [ ] Mover HU-3.1 en Trello (lo hago a mano)
- [ ] Enviar WhatsApp al frontend (migraciones) y contrato de sedes (HU-3.2)

## 2. Uso de IA — ¿Para qué la usé?
| # | Prompt / Consulta | Objetivo | Resultado | ¿Verifiqué? |
|---|-------------------|----------|-----------|-------------|
| 1 | "Soy del backend, quiero continuar" | Retomar el trabajo | Estado del equipo e inconsistencias con Trello | ✅ |
| 2 | "Lee la tarjeta de HU-3.1" | Retomar sedes con la fuente real | Tarjeta leída; análisis rehecho con 8 decisiones | ✅ Aprobé las recomendadas |
| 3 | Revisar la tabla `Location` en la BD | Saber si había conflicto | La BD local tenía la versión del backend; la migración del frontend chocaba con la nuestra | ✅ Solo lectura |
| 4 | Mensaje para el frontend por WhatsApp | Coordinar | Texto breve sobre el conflicto | ✅ Lo envío yo |
| 5 | "Haz lo necesario para que no haya conflictos con la base real, sin tocar su rama" | Evitar romper la base compartida | ADR-004: copiar sus migraciones, renombrar las nuestras, alinear schema; simulación de la base real OK | ✅ Aprobé R-1..R-9 y el reset de mis BD locales |
| 6 | Agentes arquitecto → implementador → revisor en HU-3.1 | Sedes | Módulo `locations` con aislamiento, bloqueo, auditoría y paginación | ✅ Aprobé diseño; revisor encontró un 500 con `null`, corregido |
| 7 | Correr test:int | Probar contra BD | Prisma exige mi consentimiento escrito para resetear; lo di | ✅ 97/97 y 115/115 |

## 3. Archivos modificados
- `backend/prisma/migrations/` (copia de `1_`–`3_` del frontend, `4_…` renombradas, borrada la duplicada de AiAuditCache), `backend/prisma/schema.prisma`
- `backend/src/modules/locations/**` (nuevo), `backend/src/common/**` (location-policy, paginated, interceptor, api-envelope), `companies` (sin LocationNameTakenError, reglas de sede), `scripts/backfill-default-company.ts`, `test/**`
- `backend/AGENTS.md`, `backend/memory.md`, `docs/adr/ADR-004-…md`, `docs/adr/ADR-002-…md`, `docs/hu/HU-3.1.md`, `docs/hu/HU-01.md` (nota), `docs/guias/HU-3.1-guia-estudio.md`, `docs/development/*`
- Commits: bf9c861, 8b59e88 (+ cierre) · Rama: `feature/multi-tenant` (publicada)

## 4. ¿Qué NO usé de la IA y por qué?
- Decisiones: retomar HU-3.1, el centro de costos como campo, no tocar la rama del frontend y los resets de mis BD locales los decidí yo.
- No se tocó la base real ni la rama `frontend`: la coordinación es por WhatsApp.
- Trello: lo muevo yo a mano (la cuenta conectada no es la mía).

## 5. Tiempo ahorrado (estimado)
- (a completar por Santiago)

## 6. Bloqueadores / pendientes
- Confirmar con el frontend qué migraciones tiene la base real (`SELECT migration_name FROM _prisma_migrations`) antes de desplegar el backend.
- Yesid debe resetear sus BD locales al hacer pull (migraciones renombradas) y conocer los cambios en `common/`.
- Contrato de sedes y `meta` por confirmar con el frontend (HU-3.2); revisar Swagger a mano.
- Backfill de Action Fitness (NIT real) pendiente; `Location` sin FK hasta entonces.

## 7. Próximos pasos
- Mover HU-3.1 en Trello y enviar los mensajes al frontend.
- Estudiar HU-3.1 con la guía.
- Elegir la siguiente HU (HU-05 Colaboradores depende de HU-3.1, ya lista).

---

# Reporte Diario de Uso de IA — Santiago Otalora (Backend)
**Fecha:** 2026-12-19 (sesión iniciada el 2026-12-18 por la noche)
**Herramienta:** Claude Code (CLI) con agentes propios (`.claude/agents/`)
**Modelo usado:** Claude Opus 5.5 (sesión principal / orquestador) y agentes analista, arquitecto, implementador y revisor

---

## 1. Tareas del día (Scrum)
- [x] Protocolo de inicio de sesión solo para el equipo backend (el frontend trabaja con normalidad)
- [x] HU-01: PostgreSQL local configurado, migraciones aplicadas, test:int 37/37 (corregida una prueba de rate limit) → revisión 3 APROBADA
- [x] HU-2.2 Autenticación: decisión de 2FA con Google Authenticator (reemplaza al PIN) → análisis (D-1..D-13) → diseño (B-1..B-22, ADR-003) → implementación → revisión 1 y 2 **APROBADO** (195 unitarias, 96 de integración)
- [x] Contrato de `auth/*` compartido con Jamh (HU-2.1, frontend)
- [x] Regla nueva en `AGENTS.md` §3.4: código entendible para un equipo junior
- [x] Guía de estudio de HU-2.2 (`backend/docs/guias/HU-2.2-guia-estudio.md`)
- [x] Refactor: contador de intentos de login con Prisma en vez de SQL crudo → revisión 3 APROBADA
- [ ] HU-3.1 Sedes: análisis hecho pero **cancelada** por no poder leer la tarjeta de Trello
- [ ] Mover HU-01 y HU-2.2 en Trello (lo hago a mano)

## 2. Uso de IA — ¿Para qué la usé?
| # | Prompt / Consulta | Objetivo | Resultado | ¿Verifiqué? |
|---|-------------------|----------|-----------|-------------|
| 1 | "Que el protocolo de inicio solo aplique a backend" | No molestar al equipo de frontend | `session-start.md`, README y AGENTS ajustados | ✅ |
| 2 | Configurar BD local y correr test:int de HU-01 | Cerrar HU-01 | 36/37 → bug de la prueba → 37/37 | ✅ Autoricé el reset de la BD de pruebas |
| 3 | "Verificación por Google" en el login | Definir el mecanismo | Elegí Google Authenticator (2FA), obligatorio para ADMIN/SUPER_ADMIN, reemplaza al PIN | ✅ Decisión mía |
| 4 | Agentes analista → arquitecto → implementador → revisor en HU-2.2 | Auth completa | Login en dos pasos, refresh rotado, 2FA, guards, rate limit, scripts | ✅ Aprobé análisis y diseño (B-3 cambiado a 20 por IP) |
| 5 | Mensaje para Jamh | Coordinar con frontend | Texto listo con los cambios del login | ✅ Lo envié |
| 6 | Agente analista en HU-3.1 | Sedes | Análisis desde documentación | ❌ Cancelé: no se pudo leer la tarjeta |
| 7 | "Soy junior, quiero entender el código" | Código mantenible | Regla AGENTS §3.4 + guía de estudio + refactor del SQL crudo | ✅ |

## 3. Archivos modificados
- `backend/src/modules/auth/**` (nuevo), `backend/src/common/**`, `companies` y `health` (sin PIN, `@Public`), `prisma/` (migración `20261218150000_add_auth_two_factor`), `test/**`, scripts de SUPER_ADMIN
- `backend/AGENTS.md`, `backend/memory.md`, `backend/docs/hu/HU-01.md`, `HU-2.2.md`, `HU-3.1.md` (borrador), `docs/adr/ADR-003-autenticacion-2fa.md`, `docs/guias/HU-2.2-guia-estudio.md`, `docs/development/*`
- Commits: bcd72e3, 2c8a9ca, fe2f97e, 58f6d72, 0d094fd, bfcc1d1, b8bd233, 6468a67 (+ cierre) · Rama: `feature/multi-tenant` (publicada)

## 4. ¿Qué NO usé de la IA y por qué?
- Decisiones: el tipo de 2FA, quitar el PIN, los límites de intentos y cancelar HU-3.1 las tomé yo.
- Contraseña de PostgreSQL: la elegí yo; la IA restauró la seguridad de `pg_hba.conf` y verificó que pide contraseña.
- No se creó SUPER_ADMIN en la BD compartida (espera a que el frontend actualice su Prisma).
- Trello: lo muevo yo a mano.

## 5. Tiempo ahorrado (estimado)
- (a completar por Santiago)

## 6. Bloqueadores / pendientes
- Sin acceso a Trello desde Claude: no se pueden leer las tarjetas (HU-3.1 cancelada por eso).
- Frontend: integrar el contrato de `auth/*` (Jamh) y actualizar su Prisma antes de crear el SUPER_ADMIN.
- Actualizar RF-06 y `decisions.md` (PIN → Google Authenticator).
- NIT real de Action Fitness para el backfill (sin él, los usuarios antiguos no pueden entrar).

## 7. Próximos pasos
- Estudiar HU-2.2 con la guía.
- Mover HU-01 y HU-2.2 en Trello.
- Pasar a Claude el contenido de la tarjeta de HU-3.1 para retomarla.

---

# Reporte Diario de Uso de IA — Santiago Otalora (Backend)
**Fecha:** 2026-12-18
**Herramienta:** Claude Code (CLI) con agentes propios (`.claude/agents/`)
**Modelo usado:** Claude Opus 5.5 (sesión principal / orquestador); los agentes analista, implementador y revisor usan Sonnet según su definición

---

## 1. Tareas del día (Scrum)
- [x] Análisis del proyecto actual (repo, ramas, documentación, Trello y backend Next) — informe de 15 secciones
- [x] Plan del nuevo backend NestJS: decisiones D-01..D-08 (NestJS en `backend/`, Prisma 7 + PostgreSQL, `Company` + `companyId`, capas, BD actual, no tocar frontend)
- [x] Crear la rama `feature/multi-tenant` desde `develop` (local)
- [x] Adaptar los 4 agentes al proyecto: arquitecto, analista, implementador y revisor
- [x] Sistema de seguimiento para dos integrantes (Santiago y Yesid): identificación al iniciar sesión, progreso individual, estado del equipo e historial
- [x] Reglas de Git compartido: `pull --ff-only` al empezar y push al terminar (con confirmación)
- [x] Eliminar los agentes viejos de RiwiTV en los que se basaron los nuevos
- [x] HU-01 Registro de empresa: análisis → 8 decisiones → diseño (A-1..A-17, ADR-001 y ADR-002) → implementación → revisión 1 (cambios necesarios) → correcciones → revisión 2 **APROBADO (código)**
- [ ] Pendiente: ejecutar pruebas de integración de HU-01 con BD PostgreSQL local
- [ ] Pendiente: commit y push de `feature/multi-tenant`
- [ ] Pendiente: mover la tarjeta HU-01 en Trello (sin acceso al tablero desde mi cuenta)

## 2. Uso de IA — ¿Para qué la usé?
| # | Prompt / Consulta | Objetivo | Resultado | ¿Verifiqué? |
|---|-------------------|----------|-----------|-------------|
| 1 | "FASE 0: analiza el proyecto sin modificar nada (repo, ramas, docs, Trello, backend)" | Entender el estado real antes de reconstruir | Informe con estado, reglas de negocio y 8+ hallazgos de seguridad del código anterior | ✅ Revisé el informe y tomé las decisiones de la Fase 2 |
| 2 | "FASE 2: planifica el backend NestJS y adapta los 4 agentes del proyecto anterior" | Arquitectura y flujo de trabajo con IA | `backend/AGENTS.md`, plan, integración con frontend, 4 agentes | ✅ Elegí rama, carpeta, ORM y modelo multiempresa |
| 3 | "FASE 3: sistema de seguimiento para Santiago y Yesid + inicio de la primera HU" | Trabajo en equipo sin perder contexto | Archivos de progreso, hook de inicio de sesión, reglas de Trello y Git | ✅ Definí las reglas de Trello (In Progress / Review) |
| 4 | Agente analista sobre HU-01 | Criterios, reglas y riesgos de la HU | Análisis con 12 decisiones abiertas | ✅ Respondí las 8 principales (una distinta a la recomendada: correo duplicado con mensaje específico) |
| 5 | Agente arquitecto sobre HU-01 | Diseño técnico por capas | Diseño con 17 decisiones, 2 ADRs, plan de 11 pasos | ✅ Aprobé el diseño; luego quité Docker porque ninguna HU lo pide |
| 6 | Agente implementador sobre HU-01 | Código de la fundación y del registro de empresa | NestJS + Prisma, módulo `companies`, 61 pruebas unitarias, 37 de integración | ✅ Tests, lint y build verificados por el orquestador; ❌ integración sin ejecutar (falta BD) |
| 7 | Agente revisor (2 revisiones) | Control de calidad y seguridad | R1: 2 bloqueantes (error 500 con cuerpo vacío, documentación no escrita); R2: aprobado | ✅ La IA del implementador reportó documentación que no existía: se detectó y corrigió |

## 3. Archivos modificados
- `backend/` (nuevo): `AGENTS.md`, `memory.md`, `docs/` (plan, integración frontend, ADR-001, ADR-002, expediente `hu/HU-01.md`, `development/` con el seguimiento), código NestJS en `src/`, `prisma/` (schema + migración aditiva `20261218120000_add_company_tenancy`), `test/`
- `.claude/agents/backend-{arquitecto,analista,implementador,revisor}.md` y `.claude/settings.json` (hook de inicio de sesión)
- Eliminados: `agents.md` y `docs/agentes/` (agentes viejos de RiwiTV, sin seguimiento en Git)
- Commits: ninguno todavía · PR: ninguno · Rama: `feature/multi-tenant` (solo local)

## 4. ¿Qué NO usé de la IA y por qué?
- Decisiones de producto y arquitectura (registro público, datos fiscales, ORM, multiempresa, sin Docker): las tomé yo; la IA solo propuso opciones.
- Base de datos real: la IA no se conectó ni aplicó migraciones; la migración se generó sin conexión y solo se aplicará con mi aprobación.
- Trello: no se movió ninguna tarjeta con una cuenta que no fuera la mía.
- Frontend: no se tocó (no tengo permitido modificarlo).
- Credenciales: la IA no creó `.env` ni probó contraseñas del PostgreSQL local.

## 5. Tiempo ahorrado (estimado)
- (a completar por Santiago)

## 6. Bloqueadores / pendientes
- Mi cuenta de Trello conectada no ve el tablero Nomiflex: la tarjeta HU-01 sigue en Sprint Backlog.
- Pruebas de integración de HU-01 sin ejecutar: falta crear `nomiflex_dev` y `nomiflex_test` en el PostgreSQL local y el `backend/.env`.
- NIT y razón social reales de Action Fitness para asignar los datos actuales a su empresa.
- Comunicar al equipo de frontend el ADR-002 (migraciones nuevas solo desde `backend/`).
- Propuesta para HU-2.2: login con mecanismo de Google además del PIN (reCAPTCHA u OAuth), por confirmar y añadir a Trello.

## 7. Próximos pasos (mañana)
- Ejecutar las pruebas de integración de HU-01 y, si pasan, commit + push de `feature/multi-tenant` para que Yesid pueda trabajar.
- Resolver el acceso a Trello y mover HU-01 a Review / Done.
- Coordinar con Yesid la siguiente historia (HU-2.2 depende de HU-01).
