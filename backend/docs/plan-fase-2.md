# Plan Fase 2 — Backend NestJS de Nomiflex

Fecha: 2026-12-18 · Rama: `feature/multi-tenant` (desde `origin/develop` dd24524) · Estado: **propuesta para revisión**.

## 1. Rama del backend

- **Nombre documentado:** `feature/multi-tenant`. Fuentes: Sprint Backlog Sprint 1 (`docs/archive/historical/Nomiflex_Sprint_Backlog_Sprint_1.docx`, SB-01 "Preparar rama Backend: crear la rama feature/multi-tenant desde develop") y checklist de la tarjeta Trello HU-01 ("SB-01: Actualizar develop y crear rama feature/multi-tenant"). Convención general en `DOCS.md` §9 (GitFlow: `feature/`, `fix/`, `docs/` desde `develop`).
- **Rama `Backend`:** existe (local y remota), apunta al mismo commit que `main` (10d965f), sin trabajo propio y fuera de la convención. Se deja intacta.
- **Creada:** en local con `git switch --no-track -c feature/multi-tenant origin/develop`. Sin push. `main`, `Backend` y `develop` intactas.
- Nota: el plan del Sprint 1 concebía esta rama para cambios Prisma dentro del monolito; ahora alberga el backend NestJS en `backend/` (D-01, D-03).

## 2. Análisis de los agentes originales (proyecto RiwiTV)

| Archivo original | Rol | Reutilizable | Exclusivo de RiwiTV (eliminado) |
|---|---|---|---|
| `agents.md` ("Agente MD") | Guía común + arquitectura | Memoria viva con formato de entrada; regla de simplicidad; seguridad no negociable; guard global con `@Public`/`@Roles`; nunca rol desde el cliente; refresh hasheado SHA-256 + rotación; mensajes de auth genéricos; ValidationPipe estricto; checklist final | HU-001..010 de cine; TypeORM; patrón DAO; CommonJS con imports `.js`; repo y PDF de RiwiTV; `ConfigService` propio en lugar de `@nestjs/config`; prohibición de interfaces/repositorios (choca con capas); rutas y contratos de cine |
| `docs/agentes/analista.md` | Análisis previo, solo lectura | Formato con criterios verificables, origen de cada punto, "fuera del plan", solo lectura | Backlog en Markdown local y repo original como fuentes; respuesta `FUERA DE ALCANCE` ligada a HU-001..010 |
| `docs/agentes/implementador.md` | Implementa plan aprobado | Implementar exactamente lo aprobado, un cambio por paso, test por comportamiento, verificación final, prohibiciones git | Vitest con `vi.fn()` como única forma de test; DAO; convenciones RiwiTV |
| `docs/agentes/revisor.md` | Revisión, solo lectura | Formato APROBADO / CAMBIOS NECESARIOS, evidencia por criterio, ejecuta test/lint/build, sin "aprobado con reservas" | Checklist de convenciones RiwiTV (imports `.js`, `domain.enums.ts`, `database.ts`) |

**No existía agente arquitecto** separado: la arquitectura estaba embebida en `agents.md`. Se creó `backend-arquitecto` como dueño de `backend/AGENTS.md`.

## 3. Agentes adaptados

| Agente | Archivo | Escribe | Herramientas | Responsabilidad |
|---|---|---|---|---|
| Arquitecto | `.claude/agents/backend-arquitecto.md` | `backend/AGENTS.md`, §2 de expedientes, ADRs, decisiones en memory | Read, Grep, Glob, Bash (lectura), Edit, Write | Diseño técnico por HU, capas, contratos, modelo de datos, aislamiento por empresa |
| Analista | `.claude/agents/backend-analista.md` | Nada (solo lectura) | Read, Grep, Glob, Bash (lectura), **solo lectura de Trello** | Criterios, reglas, dependencias, seguridad, multitenancy, inconsistencias, con origen citado |
| Implementador | `.claude/agents/backend-implementador.md` | `backend/**`, §3, memory | Read, Edit, Write, Grep, Glob, Bash | Implementar el diseño aprobado con tests; sin decisiones arquitectónicas |
| Revisor | `.claude/agents/backend-revisor.md` | Nada (solo lectura) | Read, Grep, Glob, Bash | Revisión con evidencia; ejecuta test/lint/build; APROBADO o CAMBIOS NECESARIOS |

Las herramientas de escritura de Trello no se conceden a ningún agente.

## 4. Flujo de coordinación

```
Responsable elige HU
  └─► Analista (lee Trello + docs + código anterior) ──► §1 Análisis ──► [aprobación]
        └─► Arquitecto ──► §2 Diseño técnico (+ ADR si hace falta) ──► [aprobación]
              └─► Implementador ──► código + tests + §3 + memory.md
                    └─► Revisor ──► §4 Revisión n
                          ├─ CAMBIOS NECESARIOS ─► Implementador (solo esos hallazgos) ─► Revisor
                          └─ APROBADO ─► Responsable decide commit / PR
```

- **Orquestador:** la sesión principal de Claude Code. Lanza un agente a la vez por HU, guarda en el expediente las respuestas de los agentes de solo lectura y pide las aprobaciones.
- **Sin escrituras concurrentes:** una HU activa en implementación a la vez; cada sección del expediente tiene un solo dueño; el revisor no edita.
- **Bloqueo:** el implementador se detiene si falta §1 o §2 aprobados.
- **Contexto compartido:** `backend/AGENTS.md` (reglas), `backend/memory.md` (estado), `backend/docs/hu/<HU>.md` (expediente).

## 5. Análisis de la decisión NestJS independiente

| Aspecto | Antes (monolito Next) | Ahora (NestJS independiente) | Consecuencia |
|---|---|---|---|
| Autenticación | NextAuth Credentials, cookie, 30 días | JWT propio de acceso corto + refresh rotado | NextAuth deja de ser la autoridad; el frontend cambia su login (ver integracion-frontend.md) |
| Autorización | `proxy.ts` + `if role` en cada handler | Guard global JWT + `RolesGuard` + `companyId` del token | Centralizada; desaparecen comprobaciones dispersas |
| Sesiones | Sin revocación | `tokenVersion` + tabla de sesiones de refresh | Resuelve SEC-03 |
| Rate limit | `Map` en memoria del edge | `@nestjs/throttler` (almacén compartido si hay varias instancias) | Resuelve SEC-04 según despliegue |
| Comunicación | Fetch mismo origen | Otro origen, CORS con credenciales | Lista blanca de orígenes; CSRF en refresh si cookies cross-site |
| Variables | `NEXTAUTH_*`, `DATABASE_URL` | `JWT_*`, `CORS_ORIGINS`, `DATABASE_URL`, `AI_*` en el backend; `NEXT_PUBLIC_API_URL` en el frontend | Dos conjuntos de secretos |
| Endpoints | `/api/*` Route Handlers | `/api/v1/*` con contrato uniforme | Reescritura del consumo en el frontend |
| BD | Prisma desde Next | Prisma desde `backend/prisma` | Una sola app debe ser dueña de las migraciones (decisión pendiente 7) |
| Despliegue | Vercel (una app) | Dos despliegues | Elegir hosting del backend (pendiente 8) |
| Lógica de negocio | En handlers y en el navegador | Dominio puro en `modules/*/domain` | Fuente única en servidor; los cálculos del cliente deberán retirarse |
| Generación de documentos | Excel en servidor y PDF en cliente | Excel en backend; datos del desprendible desde la API | El PDF puede seguir en cliente con datos del servidor |
| IA | `src/infrastructure/ai` en Next (develop) | Módulo `ai` del backend (se porta) | Reutilizar anonimización y mock; claves solo en backend |

Elementos de la implementación anterior que **deben cambiar** (no se portan tal cual): autoseed y PIN por defecto, contraseña = cédula, JWT sin revocación,
rate limit en memoria, cierres no transaccionales y pago duplicado, PUT de turnos sin validación común, búsqueda `email contains` en reset,
reactivación de cuentas desde importación Excel, mensajes de login que permiten enumerar, `CURRENT_TENANT` fijo, unicidades globales, dinero en `Float`.

Elementos que **se conservan** como reglas de dominio (portar con golden tests): valor hora /210 a 4 decimales, franja nocturna 19–06 (35 %), extras desde el minuto 481 y máximo 2 h/día,
festivos colombianos (Emiliani/Pascua) y cruce de medianoche, turnos predefinidos y reglas de PARTIDO y fin de semana, parámetros legales por año, IBC con piso proporcional,
ciclo `EN_CURSO → CERRADA → PAGADA` inmutable, `EMPLOYEE` limitado a sus propios datos.

## 6. Arquitectura

Definida en `backend/AGENTS.md` §3 (estructura, regla de dependencias, simplicidad) y §6 (seguridad y multitenancy).
Modelo multitenant: `Company(id, name, nit único, status, createdAt)`; `companyId` NOT NULL en `User` (salvo `SUPER_ADMIN`), `Location`, `Employee`, `WorkLog`, `PayrollPeriod`, `AuditLog`, alertas/caché de IA; unicidades por empresa.

## 7. Organización de las historias del backend

| Fase | HU (Trello) | Contenido | Depende de |
|---|---|---|---|
| 0 | HU-00 Fundación *(sin tarjeta; propuesta en `docs/audits/2026-12-17-trello-vs-codigo.md`)* | Scaffold NestJS, config validada, Prisma + `Company`, filtro de errores, interceptor de respuesta, guards base, Swagger, Helmet/CORS/throttler, health, Vitest + integración, CI del backend | Aprobación |
| 1 | HU-01 Registro de empresa | `POST /companies/register` (empresa + sede inicial + ADMIN en transacción, NIT único) | HU-00 |
| 1 | HU-2.2 Auth Super Admin | Login con PIN, access/refresh, revocación, bootstrap de `SUPER_ADMIN`, protección de rutas | HU-00, HU-01 |
| 1 | HU-04 Usuarios/invitaciones/roles | Invitación, pendientes, aprobación, roles por empresa | HU-2.2 |
| 2 | HU-3.1 Sedes | CRUD por empresa | HU-2.2 |
| 2 | HU-05 Colaboradores | CRUD, cédula única por empresa, importación Excel segura | HU-3.1 |
| 3 | HU-07 Motor CST (dominio) | Port del motor + golden tests; liquidación única cuando se decida E2.2 | HU-00 |
| 3 | HU-06 Turnos | Validador único crear/editar, festivos, solapes, período cerrado | HU-05, HU-07 |
| 4 | HU-08 Cierre y auditoría | Transacción + `AuditLog`, un solo camino de pago | HU-06, HU-07 |
| 4 | Soporte HU-13/14/15 | Consolidado, datos de desprendible, Excel | HU-08 |
| 5 | HU-9.1 / 10.1 / 11.1 | IA con anonimización, persistencia de alertas, respaldo determinista | HU-08 + decisiones de alcance |

## 8. Plan progresivo

1. Aprobar este plan, los agentes y las decisiones pendientes prioritarias (1, 2, 3, 7, 8 de `memory.md`).
2. HU-00 pasa por el flujo completo (analista → arquitecto → implementador → revisor). Es la primera prueba del sistema multiagente.
3. Fase 1 (empresa + autenticación) antes de exponer cualquier dato. Coordinar con frontend la opción de autenticación.
4. Fases 2–4 en orden, una HU activa a la vez; cada HU termina con revisión APROBADO.
5. Fase 5 (IA) cuando el cierre sea fiable.
6. Migración de datos de Action Fitness como empresa por defecto, en un paso planificado y reversible (sin operaciones destructivas).

## 9. Archivos creados en esta fase

`backend/AGENTS.md`, `backend/memory.md`, `backend/docs/plan-fase-2.md`, `backend/docs/integracion-frontend.md`, `backend/docs/hu/README.md`,
`.claude/agents/backend-arquitecto.md`, `.claude/agents/backend-analista.md`, `.claude/agents/backend-implementador.md`, `.claude/agents/backend-revisor.md`.
Sin commit. Los archivos originales `agents.md` y `docs/agentes/*` (RiwiTV) se eliminaron el 2026-12-18 por decisión de Santiago Otalora; su contenido útil quedó adaptado en `backend/AGENTS.md` y `.claude/agents/`.
