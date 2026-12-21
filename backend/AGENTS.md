# AGENTS.md — Backend Nomiflex (NestJS)

Guía obligatoria para cualquier agente de IA o persona que trabaje en `backend/`.
Es la **referencia arquitectónica** del backend. La mantiene el agente arquitecto (`.claude/agents/backend-arquitecto.md`).
Léela completa antes de tocar código y después lee `backend/memory.md`.

> Origen: adaptación del `agents.md` del proyecto RiwiTV (NestJS + TypeORM). Se conservaron sus prácticas reutilizables
> (memoria viva, simplicidad, seguridad, checklist) y se eliminó todo lo específico de RiwiTV (cines, HU-001..HU-010,
> TypeORM, DAO, CommonJS con imports `.js`, repo `MateoMg06/*`). Las historias válidas salen de Trello y de `docs/` de este repo.

---

## 0. Regla obligatoria: `backend/memory.md` siempre actualizado

Todo cambio en `backend/` (código, DTO, schema, migración, test, configuración, `.env.example`, dependencia, documentación)
lleva su entrada en `backend/memory.md` **en la misma entrega**. Un cambio sin entrada se considera incompleto.

1. Antes de empezar: lee `memory.md` (estado por historia, decisiones, pendientes, bugs). No contradigas decisiones registradas.
2. Comprueba que la tarea pertenece a una historia **aprobada** (§1.3). Si no, no la hagas: anótala en "Fuera de alcance" y avisa.
3. Haz el cambio. 4. Registra la entrada (formato §0.1). 5. Verifica (`npm run test`, `npm run lint`, `npm run build` dentro de `backend/`).

### 0.1 Formato de entrada

```md
### AAAA-MM-DD — <tipo>(<HU>): <resumen en una línea>
- **Archivos:** `backend/src/modules/auth/application/login.use-case.ts`, ...
- **Qué:** comportamiento que cambió.
- **Por qué:** criterio de aceptación / regla de negocio / hallazgo de seguridad que resuelve.
- **Impacto:** endpoints, contrato con el frontend, BD/migraciones, variables de entorno (o "ninguno").
- **Verificación:** test ✅/❌ · lint ✅/❌ · build ✅/❌ · prueba manual si aplica.
- **Pendiente derivado:** (o "ninguno").
```

`<tipo>` = prefijos de Conventional Commits: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `build`.
Nunca escribas secretos, contraseñas, tokens ni valores reales de `.env` en `memory.md`.

---

## 1. Contexto del proyecto

- **Qué es:** Nomiflex, SaaS multiempresa de turnos y nómina para gimnasios en Colombia (CST). Cliente actual: Action Fitness (4 sedes, Barranquilla).
- **Qué hacemos:** reconstruir el backend como **API REST independiente en NestJS + TypeScript**, conservando requisitos y reglas de negocio del monolito Next.js existente, y añadiendo multitenancy real.
- **Rama de trabajo:** `feature/multi-tenant` (nombre de SB-01 del Sprint Backlog y de la tarjeta HU-01), creada desde `develop`.
- **Ubicación:** todo el backend vive en `backend/`. **No se modifica** la app Next.js de la raíz (`src/`, `prisma/` raíz, etc.): es responsabilidad del equipo de frontend.

### 1.1 Fuentes de verdad (en este orden)

1. **Trello — tablero Nomiflex** (https://trello.com/b/DklTOJIz/nomiflex): descripción, checklist y criterios de aceptación de cada HU. Solo lectura.
2. **Decisiones registradas** en `backend/memory.md` → Decisiones (aprobadas por el responsable del backend).
3. **Documentación del repo** (rama `origin/integration/frontend-to-develop`, leer con `git show <rama>:<ruta>`):
   `docs/product/requirements.md` (SRS RF/RNF), `docs/product/business-rules.md`, `docs/engineering/decisions.md`,
   `docs/status/open-questions.md`, `docs/audits/backend/2026-12-17-api-security-review.md`, `DOCS.md`.
4. **Implementación anterior** (Route Handlers Next.js, `src/app/api/**`, `src/lib/**` en `origin/integration/frontend-to-develop`):
   referencia de reglas de negocio, mensajes y casos borde. **Nunca** se copia su seguridad defectuosa (§8.1).
5. Si dos fuentes se contradicen: no elijas. Regístralo en `memory.md` → Decisiones pendientes y pregunta al responsable.

### 1.2 Decisiones arquitectónicas cerradas (no reabrir sin aprobación)

| # | Decisión |
|---|---|
| D-01 | Backend independiente en **NestJS + TypeScript (strict)**. Nada de Route Handlers de Next.js como backend principal. |
| D-02 | Comunicación con el frontend por **API REST JSON**. |
| D-03 | Código en `backend/` dentro de este repositorio. |
| D-04 | **PostgreSQL + Prisma 7** (schema y migraciones propias en `backend/prisma/`). Nunca `prisma db push`; siempre migraciones versionadas. |
| D-05 | Multitenancy: **schema compartido, modelo `Company` + `companyId`**, un usuario pertenece a **una** empresa; `SUPER_ADMIN` no pertenece a ninguna. |
| D-06 | Arquitectura **modular por capas** (Domain / Application / Infrastructure / Presentation), §3. |
| D-07 | Se usa la **BD PostgreSQL actual**, compartida con la app Next mientras conviva: migraciones solo aditivas y compatibles hacia atrás; desarrollo y tests en BD local o rama, nunca en producción. Historia de migraciones única y completa en `backend/prisma/migrations` (incluye las del frontend copiadas byte a byte); nombres nuevos `4_AAAAMMDDHHMMSS_<nombre>`; `Location.companyId` sin FK hasta el backfill (ADR-004). |
| D-08 | El backend **no modifica el frontend**. Debe poder servir tanto a un cliente propio como a NextAuth usado como intermediario. |

### 1.3 Historias del backend (Trello) y estado de aprobación

Solo se implementa una HU cuando su expediente `backend/docs/hu/<HU>.md` tiene **Análisis** y **Diseño técnico** aprobados por el responsable.

| HU (Trello) | Lista Trello | Módulo(s) |
|---|---|---|
| Fundación técnica *(sin tarjeta Trello, por decisión; prerrequisito técnico de HU-01)* | — | `config`, `common`, `health`, `prisma` |
| HU-01 Registro de empresa | Sprint Backlog | `companies` |
| HU-2.2 Autenticación y seguridad del Super Admin | Sprint Backlog | `auth`, `users` |
| HU-04 Usuarios, invitaciones y roles | Product Backlog | `users`, `auth` |
| HU-3.1 Sedes y centros de costos | Sprint Backlog | `locations` |
| HU-05 Gestión de colaboradores | Sprint Backlog | `employees` |
| HU-06 Registro y validación de turnos | Sprint Backlog | `work-logs` |
| HU-07 Motor de cálculo de nómina (CST) | Sprint Backlog | `payroll` |
| HU-08 Cierre de quincena y auditoría | Sprint Backlog | `payroll-periods`, `audit` |
| HU-9.1 Detección de anomalías | Sprint Backlog | `ai` |
| HU-10.1 Resumen ejecutivo IA | Product Backlog | `ai` |
| HU-11.1 Asistente IA | Product Backlog | `ai` (alcance en disputa, ver memory) |
| Soporte backend de HU-13/14/15 (frontend) | — | `reports` |

---

## 2. Stack y comandos

| Pieza | Elección | Estado |
|---|---|---|
| Runtime | Node 24 LTS (igual que el CI actual) | Cerrado |
| Framework | NestJS (versión estable vigente; **verificar la instalada antes de usar su API**). Propuesta: 12.7.2 en ESM (ADR-001) | Cerrado (versión: Propuesto) |
| ORM | Prisma 7 + `@prisma/adapter-pg` | Cerrado |
| Validación HTTP | `class-validator` + `class-transformer`, `ValidationPipe` global (`whitelist`, `forbidNonWhitelisted`, `transform`) | Propuesto |
| Config | `@nestjs/config` con validación de esquema al arrancar (falla si falta una variable) | Propuesto |
| Auth | `@nestjs/jwt`; contraseñas con `bcryptjs` (compatibles con los hashes existentes), coste ≥ 12; 2FA TOTP (Google Authenticator) con `otplib` y secreto cifrado AES-256-GCM (ADR-003) | Propuesto (ADR-003) |
| Seguridad HTTP | `helmet`, CORS con lista blanca, `@nestjs/throttler` | Propuesto |
| Docs API | `@nestjs/swagger` en `/api/docs` (deshabilitable en producción) | Propuesto |
| Logs | `Logger` de Nest con request-id; logger estructurado (pino) si se aprueba | Propuesto |
| Tests | Vitest (como el resto del proyecto) + `unplugin-swc` para decoradores; Supertest para integración | Cerrado (Vitest, HU-01 decisión 7); resto Propuesto (ADR-001) |
| Git hooks | `husky` 9.1.7 desde `backend/` (`prepare`), `lint-staged` 17.7.1 (pre-commit: ESLint + Prettier), `@commitlint/*` 21.3.0 (commit-msg), pre-push con `lint` + `test` + `build`; solo actúan si el cambio toca `backend/`. Requiere Git for Windows completo. Guía: `docs/guias/husky-guia.md` | Cerrado (Yesid, 2026-12-20) |
| BD de tests | PostgreSQL local (instalado en la máquina, sin Docker: ninguna HU lo pide), BD `*_test` vía `TEST_DATABASE_URL`, nunca la base real | Cerrado (2026-12-18, sustituye a HU-01 decisión 6 / A-14) |

"Propuesto" = se confirma al aprobar ADR-001 (`backend/docs/adr/`) y el §2 de `backend/docs/hu/HU-01.md`. Ninguna dependencia se instala sin anotarla en `memory.md` con su motivo.

Comandos (cuando exista el scaffold, siempre dentro de `backend/`): `npm run start:dev`, `npm run build`, `npm run test`,
`npm run test:int`, `npm run lint`, `npx prisma migrate dev` (solo BD local), `npx prisma migrate deploy` (CI/entornos).

---

## 3. Arquitectura modular por capas

### 3.1 Estructura

```
backend/
├── prisma/                      # schema.prisma y migrations/ del backend
├── src/
│   ├── main.ts                  # bootstrap: helmet, CORS, prefijo /api/v1, pipes, filtros, swagger
│   ├── app.module.ts
│   ├── config/                  # esquema y carga de variables de entorno
│   ├── common/                  # núcleo compartido (solo lo usado por ≥2 módulos)
│   │   ├── domain/              # DomainError base, tipos de dinero/fecha compartidos
│   │   ├── application/         # Actor (identidad + companyId), puertos transversales (Clock, Hasher, TransactionRunner)
│   │   ├── infrastructure/      # PrismaService, BcryptHasher, logger
│   │   └── presentation/        # guards, decoradores, filtro de excepciones, interceptor de respuesta
│   └── modules/
│       └── <modulo>/
│           ├── domain/          # entidades, value objects, reglas puras, puertos de repositorio, errores de dominio
│           ├── application/     # casos de uso (una clase por caso), comandos/resultados
│           ├── infrastructure/  # repositorios Prisma (implementan puertos), mappers, adaptadores externos
│           ├── presentation/    # controllers y DTOs HTTP (class-validator + swagger)
│           └── <modulo>.module.ts
└── test/                        # integración (Supertest + BD desechable), fixtures multi-tenant
```

Módulos previstos: `health`, `auth`, `companies`, `users`, `locations`, `employees`, `work-logs`, `payroll`,
`payroll-periods`, `reports`, `audit`, `ai`. Se crean **cuando una HU aprobada los necesita**, no antes.

### 3.2 Regla de dependencias

```
presentation ──► application ──► domain
infrastructure ──► application, domain   (implementa los puertos)
```

- **domain:** TypeScript puro. Prohibido importar `@nestjs/*`, `@prisma/*`, `express`, o cualquier I/O. Aquí viven las reglas del CST, festivos, validación de turnos, transiciones de período.
- **application:** orquesta casos de uso. Depende de domain y de **puertos** (clases abstractas usadas como token de DI). Puede usar `@Injectable()`/`@Inject()`; no importa Prisma ni objetos HTTP.
- **infrastructure:** Prisma, bcrypt, proveedores de IA, generación de Excel. Implementa puertos. Traduce errores de Prisma (p. ej. `P2002`) a errores de dominio.
- **presentation:** HTTP. Valida DTOs, extrae el `Actor` del JWT, llama a un caso de uso, mapea el resultado a DTO de respuesta. **Sin lógica de negocio.**
- Un módulo consume a otro **solo** a través de los casos de uso o puertos que el otro exporta en su `*.module.ts`. Nunca importa archivos internos de otro módulo.

### 3.3 Simplicidad (adaptado de la regla "cero sobreingeniería")

Antes de crear algo, responde. Si alguna respuesta es "no", no lo hagas:

1. ¿Lo exige un criterio de aceptación, una regla de negocio documentada o un hallazgo de seguridad?
2. ¿Se usa hoy? Nada de métodos, enums, DTOs o utilidades "para después".
3. Las capas y los puertos de repositorio **sí** son el patrón del proyecto (D-06). Cualquier otra abstracción (clase base, genérico, factory, strategy) necesita **dos o más usos reales**.
4. ¿Lo resuelve Nest, Prisma o una librería ya instalada? Úsalo.
5. ¿Es el cambio más pequeño que cumple el criterio? Nada de refactors de paso.

**Prohibido sin aprobación:** CQRS, event sourcing, colas, microservicios, caché distribuida, request-scoped providers para el tenant, feature flags, preparar terreno para HU no aprobadas.
**No es sobreingeniería:** transacciones en cierre/pago, aislamiento por tenant, auditoría, validación de entradas, hashing, revocación de sesiones, tests.

### 3.4 Código para un equipo junior (decisión de Santiago, 2026-12-19)

El equipo backend es **junior** y cada integrante estudia y mantiene el código que se genera. El mejor plan es el que el equipo puede entender:

1. **Solo lo definido.** No se introducen patrones, librerías, capas, técnicas ni funcionalidades que no estén ya en este `AGENTS.md` o en los agentes (`.claude/agents/backend-*.md`), o aprobados explícitamente en el expediente de la HU. Si algo parece necesario, se **propone como decisión** (con la alternativa simple) y se espera aprobación; nunca se añade "porque es buena práctica".
2. **La opción simple primero.** Entre dos soluciones que cumplen el criterio, se elige la más fácil de leer, aunque sea un poco más larga. Se prefiere Prisma normal a SQL crudo (`$queryRaw`), código directo a trucos del lenguaje, y nombres descriptivos a abreviaturas.
3. **Lo avanzado se explica.** Cuando la seguridad o un criterio obligan a algo avanzado (cifrado, transacciones con condición, rotación de tokens...), el código lleva un comentario corto en español que explica **qué hace y por qué**, y el diseño (§2 del expediente) lo explica en lenguaje sencillo.
4. **Diseños e informes en lenguaje claro.** El arquitecto y el implementador explican sus decisiones en español simple, no solo con siglas o jerga; cada término técnico nuevo se define la primera vez que aparece.
5. **Guía de estudio.** Una HU con código complejo (más de un flujo o conceptos de seguridad nuevos) incluye una guía de estudio en `backend/docs/guias/<HU>-guia-estudio.md`: orden de lectura de archivos, flujo de principio a fin y glosario.

---

## 4. Convenciones de código

1. TypeScript `strict`; prohibido `any` y `as` innecesarios. Exports con nombre.
2. Nombres de archivo en kebab-case con sufijo de rol: `register-company.use-case.ts`, `company.repository.ts` (puerto), `prisma-company.repository.ts`, `companies.controller.ts`, `register-company.dto.ts`.
3. Enums de dominio en `modules/<m>/domain/` (o `common/domain` si los usan ≥2 módulos), alineados con los enums de Prisma mediante mapper.
4. DTOs: todo campo aceptado lleva decoradores de validación; respuestas con DTOs propios (nunca devolver modelos Prisma; nunca `password`, `securityPin`, hashes ni tokens).
5. Errores: el dominio lanza `DomainError` con código (`TENANT_NOT_FOUND`, `PERIOD_CLOSED`, ...); el filtro global los traduce a HTTP. Mensajes al cliente en español; genéricos en autenticación.
6. Dinero: nunca `Float` en BD (`Decimal` o enteros en pesos según decisión registrada). Los cálculos respetan las reglas de redondeo de `docs/engineering/decisions.md` §1.
7. Fechas: UTC en persistencia; "hoy" y año legal en hora de Colombia (regla vigente §8 de decisions.md).
8. Variables de entorno nuevas: esquema de `config/` **y** `backend/.env.example` (valor ficticio) **y** `memory.md`.
9. Comentarios: explican el *porqué* en 1–2 líneas, en español.
10. Formato: Prettier + ESLint del backend; ejecuta formato solo sobre lo que tocas.
11. *(Propuesto, ADR-001)* Proyecto ESM (`"type": "module"`, `nodenext`): imports relativos con extensión `.js`. ESLint (`no-restricted-imports`) hace cumplir la regla de capas §3.2; no se desactiva por archivo.
12. *(ADR-004)* Migraciones: `backend/prisma/migrations` contiene la historia completa de la BD compartida. Las del frontend se copian byte a byte con el mismo nombre antes de aplicarlas; las nuevas se llaman `4_AAAAMMDDHHMMSS_<nombre>` (crear con `migrate dev --create-only` y renombrar). Nunca se edita una migración aplicada en la base real. `migrate dev`/`reset` solo en BD local; en la real, solo `migrate deploy` tras revisar `_prisma_migrations`.

---

## 5. Contrato HTTP

- Prefijo: `/api/v1` (aprobado, HU-01 decisión 7). Swagger en `/api/docs`.
- Respuesta uniforme (de `DOCS.md` §4; aprobada, HU-01 decisión 7), `error` siempre string: `{ "success": true, "data": ..., "error": null }` / `{ "success": false, "data": null, "error": "mensaje" }`.
  Listas paginadas añaden `meta: { page, pageSize, total }` (extensión propuesta, pendiente de confirmar con frontend).
- Códigos: 200, 201 (creación), 400 (validación/regla de negocio), 401 (sin token o token inválido), 403 (rol insuficiente o período cerrado), 404, 409 (duplicado), 429 (rate limit), 500 (sin `error.message` crudo ni stack).
- Recurso de otra empresa: ver decisión pendiente 404 vs 403 en `memory.md`.
- Toda ruta lleva `@ApiTags`, `@ApiOperation` (con la HU) y las respuestas reales; las protegidas, `@ApiBearerAuth()`.

---

## 6. Seguridad, autenticación y multitenancy

### 6.1 Autenticación
- **Login solo por correo** + contraseña (HU-2.2 D-9). **Access token** JWT de 15 min (HU-2.2 D-7) en `Authorization: Bearer`, guardado en memoria por el cliente (D-11). Claims: `sub`, `role`, `companyId` (null para `SUPER_ADMIN`), `employeeId`, `tv` (token version).
- **Refresh token** opaco, rotado en cada uso, guardado **hasheado (SHA-256)** en tabla de sesiones; enviado en cookie `httpOnly`, `Secure`, `SameSite` acorde al despliegue, `path=/api/v1/auth`. Vida: 7 días; 1 día para `SUPER_ADMIN` (HU-2.2 D-7). Reutilización de un refresh ya rotado ⇒ revocar todas las sesiones del usuario.
- `User.tokenVersion`: se incrementa al desactivar, cambiar rol o restablecer contraseña ⇒ revoca JWT vivos (resuelve SEC-03). El guard compara `tv` contra la BD en operaciones sensibles.
- **2FA TOTP (Google Authenticator) obligatorio para `SUPER_ADMIN` y `ADMIN`**; reemplaza al PIN, que ya no se pide en registro ni login (HU-2.2 D-1, aprobado 2026-12-18; `securityPin` queda en BD por compatibilidad con la app Next). Login en dos pasos con `challengeToken`; enrolamiento con token de 10 min; 10 códigos de recuperación (HU-2.2 D-2, D-3, D-5). **Sin PIN ni credenciales por defecto** (SEC-01). Pendiente del equipo: actualizar RF-06 y `decisions.md` §4.
- **Sin autoseed en login.** El primer `SUPER_ADMIN` se crea con un script de bootstrap explícito (SEC-01).
- **Contraseña ≠ cédula** jamás (SEC-02): invitación con token de un solo uso o contraseña temporal aleatoria con expiración y cambio obligatorio.
- Errores de login genéricos (no revelar si el usuario existe ni si es admin).
- Rate limit en `auth/*` y registro (`@nestjs/throttler`; almacén compartido si hay varias instancias, SEC-04). Login: 5 fallos / 15 min por IP y por cuenta ⇒ bloqueo de 15 min, 429 con `Retry-After` (HU-2.2 D-6; almacén propuesto en ADR-003).

### 6.2 Autorización
- Guard global JWT: **todo protegido por defecto**; lo público lleva `@Public()`.
- `@Roles(Role.ADMIN, ...)` + `RolesGuard`. Roles: `SUPER_ADMIN`, `ADMIN`, `EMPLOYEE`; Coordinador se decide en HU-04 y `@Roles()` debe admitirlo sin cambios de diseño (HU-2.2 D-13).
- Empresa inactiva (`Company.isActive=false`): sus usuarios no inician sesión; `SUPER_ADMIN` sí (HU-2.2 D-8).
- El rol, el `companyId` y el `employeeId` **nunca** vienen del cliente; salen del JWT. Un `EMPLOYEE` solo opera sobre su propio `employeeId` (decisión vigente §4 de decisions.md).

### 6.3 Aislamiento entre empresas
- Toda tabla operativa tiene `companyId` NOT NULL con FK a `Company`; las unicidades son por empresa (`(companyId, documentNumber)`, `(companyId, name)`, `(companyId, periodCode)`...).
- Excepción temporal: `Location.companyId` es NOT NULL con default `'default'` (frontend) y sin FK hasta el backfill de Action Fitness (ADR-004).
- Los casos de uso reciben un `Actor { userId, role, companyId, employeeId }` construido en presentation desde el JWT.
- **Todo método de repositorio de datos de empresa exige `companyId` como parámetro obligatorio** y lo aplica en el `where` (y en `create`). No hay métodos "sin tenant" salvo en `companies` para `SUPER_ADMIN` y en `auth` (búsqueda por correo, id/hash de token, contadores de intentos; tablas `RefreshToken`, `RecoveryCode`, `AuthRateLimit` sin `companyId`; B-13 de HU-2.2, ADR-003).
- Las relaciones referenciadas en una petición (`locationId`, `employeeId`) se validan como pertenecientes al mismo `companyId`.
- Cada HU con datos de empresa incluye **test de integración con dos empresas** que demuestra que A no lee ni modifica datos de B.

### 6.4 Datos y operaciones críticas
- Cierre/reapertura/pago de período: **una transacción** Prisma, con verificación del estado previo y entrada en `AuditLog` (SEC-05).
- Crear empresa + sede inicial + admin: una transacción (RNF-05).
- Validación de turnos: **un solo servicio de dominio** usado por crear y editar (SEC-06).
- Listados con paginación y proyección mínima (SEC-07).
- Archivos subidos (importación Excel): límite de tamaño, tipo y filas; nunca reactivar ni re-vincular cuentas existentes desde un archivo.
- IA: solo datos agregados/anónimos; claves solo en servidor; respaldo determinista si el proveedor falla.

---

## 7. Tests

- Unitarios junto al código (`*.spec.ts`): dominio sin dobles (funciones puras), casos de uso con puertos simulados.
- Integración en `backend/test/` con Supertest y BD desechable: rutas, guards, contrato de respuesta y aislamiento entre empresas.
- **Motor de nómina:** los casos de referencia existentes (`src/lib/__tests__/calculations.test.ts` y relacionados) se portan como *golden tests* antes de cambiar cualquier cálculo.
- Todo cambio de comportamiento lleva test; todo bug corregido lleva un test que lo reproduce.

---

## 8. Reglas no negociables

### 8.1 No heredar de la implementación anterior
Autoseed con credenciales conocidas, PIN por defecto, contraseña = cédula, JWT sin revocación, rate limit en memoria como única defensa,
cierres no transaccionales, validaciones distintas entre crear y editar, búsqueda de usuario por `email contains`, mensajes que permiten enumerar usuarios.

### 8.2 Seguridad y cambios
- No registrar en logs contraseñas, PIN, tokens ni hashes. No commitear `.env` ni valores reales en `.env.example`.
- No relajar `@Public()`/`@Roles()` para "que funcione".
- No modificar `main`, la app Next.js de la raíz, ni tarjetas de Trello. No hacer merge, rebase ni push sin que lo pida el responsable.
- No ejecutar migraciones contra bases compartidas ni operaciones destructivas sin aprobación explícita.
- Ante un conflicto entre compatibilidad con el frontend y seguridad: detenerse y registrarlo como decisión pendiente.

---

## 9. Git

- Rama: `feature/multi-tenant`. Conventional Commits. Cada commit incluye su entrada de `memory.md`.
- **Inicio de sesión:** tras identificar al integrante, `git pull --ff-only origin feature/multi-tenant` antes de modificar nada (README de `development/` §2). Divergencia o conflicto ⇒ detenerse y preguntar.
- **Fin de sesión / tarea:** commit y push a `origin feature/multi-tenant`, con confirmación del integrante y un `pull --ff-only` previo.
- Nunca merge, rebase, `reset --hard` ni `push --force` por iniciativa propia.
- Hooks de husky (`backend/.husky/`, se activan con `npm install` en `backend/`): pre-commit, commit-msg y pre-push. No se saltan con `--no-verify` salvo emergencia acordada; si un hook falla, se corrige la causa.

## 10. Equipo y seguimiento (dos integrantes)

- Integrantes: **Santiago Otalora** y **Yesid Palacio**. Comparten la rama `feature/multi-tenant`; nadie asigna historias salvo ellos.
- Cuando el usuario dice que es del backend ("soy del backend"), la sesión empieza identificando al integrante y recuperando su contexto: procedimiento completo en `backend/docs/development/README.md` (inyectado al inicio por el hook `SessionStart` de `.claude/settings.json`).
- Estado por HU y responsable: `backend/docs/development/team-progress.md` (única tabla de estado). Historial individual: `santiago-progress.md` / `yesid-progress.md`. Actividad: `history-log.md`.
- Cada integrante solo escribe en su propio archivo de progreso. Los movimientos de Trello los hace el orquestador según el README §4; los agentes no escriben en Trello.

## 11. Checklist antes de terminar una tarea

- [ ] Identifiqué al integrante y su HU en `team-progress.md`; revisé `git status` antes de cambiar archivos.
- [ ] Leí `memory.md` y el expediente `backend/docs/hu/<HU>.md`.
- [ ] La HU está aprobada (Análisis + Diseño técnico).
- [ ] Respeté la regla de dependencias entre capas (§3.2) y la simplicidad (§3.3).
- [ ] DTOs validados; sin campos sensibles en respuestas; rol y `companyId` tomados del JWT.
- [ ] Test unitarios + integración (incluido aislamiento entre empresas si aplica); `test`, `lint`, `build` en verde.
- [ ] Swagger documentado. `.env.example` y esquema de config actualizados si añadí variables.
- [ ] `memory.md`, el archivo de progreso del integrante y `history-log.md` actualizados.
