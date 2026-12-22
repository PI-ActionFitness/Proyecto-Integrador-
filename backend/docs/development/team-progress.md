# Progreso del equipo backend

Última actualización: 2026-12-22 (cierre de Yesid: husky para todo el proyecto en la rama `frontend`, 0afe4b5) · Rama: `feature/multi-tenant` (publicada en `origin` el 2026-12-18)

## Integrantes

| Integrante | Trello | Git (identidad conocida) | Archivo |
|---|---|---|---|
| Santiago Otalora | `santiagootalora5` | `Otalora010` | `santiago-progress.md` |
| Yesid Palacio | `yesidpalacio` | `hakus16` | `yesid-progress.md` |

La distribución de historias la deciden los integrantes; aquí solo se registra lo decidido.

## Estado por historia (backend)

Verificado en Trello el 2026-12-18. En Trello ambos integrantes figuran como miembros de todas las tarjetas del sprint: el **responsable real** es el registrado aquí.

| HU | Lista Trello | Responsable | Fase del flujo | Inicio | Última actualización |
|---|---|---|---|---|---|
| HU-01 Registro de empresa | Done (verificado 2026-12-20) | Santiago Otalora | Revisión 3 APROBADA; test 61/61, test:int 37/37 (BD local), lint y build ✅; cumple Done salvo NIT real del backfill y mover en Trello | 2026-12-18 | 2026-12-18 |
| HU-2.2 Auth y seguridad Super Admin | Done (verificado 2026-12-20) | Santiago Otalora | revisión 2 APROBADA; publicada; falta Trello y pendientes de equipo (B-15, RF-06, backfill) | 2026-12-18 | 2026-12-18 |
| HU-3.1 Sedes y centros de costos | In Progress (movida por Santiago 2026-12-19) | Santiago Otalora | lista para Done (Revisión 2 APROBADA; test 266/266, test:int 115/115, lint, build ✅); falta mover Trello | 2026-12-20 | 2026-12-20 |
| HU-05 Gestión de colaboradores | Sprint Backlog | — | sin iniciar | — | — |
| HU-06 Registro y validación de turnos | Sprint Backlog | — | sin iniciar | — | — |
| HU-07 Motor de cálculo CST | Sprint Backlog | — | sin iniciar | — | — |
| HU-08 Cierre de quincena y auditoría | Sprint Backlog | — | sin iniciar | — | — |
| HU-9.1 Detección de anomalías | Sprint Backlog | — | sin iniciar | — | — |
| HU-04 Usuarios, invitaciones y roles | Product Backlog | — | sin iniciar | — | — |
| HU-10.1 Resumen ejecutivo IA | Product Backlog | — | sin iniciar | — | — |
| HU-11.1 Asistente IA | Product Backlog | — | sin iniciar | — | — |

Fases: sin iniciar → análisis → diseño → implementación → revisión → correcciones → lista para Done → Done.

## Dependencias

| HU | Depende de | Motivo |
|---|---|---|
| HU-01 | Fundación técnica (incluida en HU-01) | No existe aún el proyecto NestJS |
| HU-2.2 | HU-01 | Necesita `Company` y el modelo de usuarios por empresa |
| HU-04 | HU-2.2 | Necesita autenticación y roles |
| HU-3.1 | HU-2.2 | Sedes por empresa requieren identidad y `companyId` en el token |
| HU-05 | HU-3.1 | Colaborador asociado a sede |
| HU-07 | Fundación técnica; decisión E2.2 para la liquidación final | El dominio de cálculo puede portarse antes |
| HU-06 | HU-05, HU-07 | Turnos usan colaborador, sede y cálculo |
| HU-08 | HU-06, HU-07 | Cierre sobre turnos liquidados |
| HU-9.1 / 10.1 / 11.1 | HU-08 | Analizan períodos y nómina |

## Trabajo sin integrar / riesgo de conflictos

- **Aviso para Santiago (husky para todo el proyecto, Yesid, 2026-12-22):** con la aprobación de Santiago y del frontend, Yesid publicó en `origin/frontend` el commit `0afe4b5`: un único `.husky/` en la raíz para frontend y backend, y `backend/` excluido del ESLint, el `tsconfig` y el Vitest de la raíz. En `feature/multi-tenant` no cambia nada todavía. **Quien haga el merge que junte `frontend` con `feature/multi-tenant` (p. ej. en `develop`) debe, en ese mismo merge, quitar el husky de `backend/`** (pasos en `memory.md`, punto 17, "Pendiente — paso 3"); si no, los dos `prepare` se pisan el `core.hooksPath` en cada `npm install`. Comprobar con `git merge-base --is-ancestor 0afe4b5 HEAD`.
- **Inconsistencias con Trello vistas por Yesid el 2026-12-22 (solo lectura, sin corregir la tabla):** HU-3.1 ya está en Done en Trello; HU-04, HU-10.1 y HU-11.1 están en Sprint Backlog; HU-00 está en To Do.
- **Aviso para Santiago (husky, Yesid, 2026-12-20):** Yesid añadió git hooks con husky desde `backend/`. Cambian `backend/package.json` (script `prepare`, bloque `lint-staged`, 4 devDependencies), `package-lock.json`, `.gitattributes`, `AGENTS.md` (§2 y §9) y se crean `backend/.husky/` y `commitlint.config.js`. **Tras el pull, ejecutar `npm install` en `backend/`** para activarlos. Desde entonces: pre-commit con ESLint + Prettier, mensaje validado con commitlint (scope `HU-x` permitido) y pre-push con lint + test + build. Requiere Git for Windows completo. Guía: `backend/docs/guias/husky-guia.md`.

- **Aviso para Yesid (C-9, HU-3.1, 2026-12-20):** Santiago implementa sedes y cambia archivos comunes: `common/domain/location-policy.ts` (nuevo), `common/presentation/paginated.ts` (nuevo, clase `Paginated` para listas con `meta`), `response-envelope.interceptor.ts` (añade `meta` si el controller devuelve `Paginated`) y `api-envelope.ts` (`ApiPaginatedResponse`), más `app.module.ts` (importa `LocationsModule`). Sin cambios en `schema.prisma` ni migraciones. Si Yesid hace listas paginadas, debe usar `Paginated`. Coordinar antes de tocar esos archivos.
- **Aviso para Yesid (B-22, HU-2.2, 2026-12-18):** Santiago implementa auth: cambian `common/` (errores, guards, decoradores, `PasswordHasher.compare`), `schema.prisma` (SUPER_ADMIN, tokenVersion, TOTP, RefreshToken, RecoveryCode, AuthRateLimit), `app.module.ts` y **todas las rutas pasan a estar protegidas por defecto** (`@Public()` para las públicas). Coordinar antes de tocar esos archivos.
- **Aviso para Yesid (A-17):** no empezar a implementar ninguna HU hasta que la base técnica de HU-01 (Santiago) esté commiteada y publicada en `origin/feature/multi-tenant`; crea `package.json`, `schema.prisma`, `app.module.ts` y `common/`.

- Santiago: todo commiteado y publicado en `origin/feature/multi-tenant` (2026-12-18). Yesid ya puede hacer pull.

## Inconsistencias detectadas

- 2026-12-20: la conexión MCP de Trello vuelve a ser la cuenta de **Maryuris Aragón** (ve el tablero; solo lectura para el backend). HU-05/06/07 están en `Review` en Trello por el trabajo del frontend (Next.js), no del backend NestJS. Existe la tarjeta **HU-00 — Modelo de empresa (tenant) y ADR de multitenancy** (Sprint Backlog) sin registrar aquí; su alcance lo cubre en gran parte HU-01.

- Ninguna HU de backend está en `To Do`; todas están en `Sprint Backlog` o `Product Backlog`.
- Trello: desde 2026-12-19 Santiago mueve sus tarjetas manualmente; este archivo registra la lista indicada por él.
- La conexión MCP de Trello estaba autenticada como **Maryuris Aragón** (2026-12-18). Santiago conectó su cuenta (`santiagootalora5`) el 2026-12-18, pero esa conexión **no tiene acceso al tablero Nomiflex** (solo ve su tablero personal). HU-01 no se ha movido a In Progress: sincronización pendiente.
