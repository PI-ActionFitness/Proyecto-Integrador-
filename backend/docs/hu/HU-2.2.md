# HU-2.2 — Autenticación y seguridad Super Admin

## Estado
- Trello: (por verificar) · Lista: Sprint Backlog (último dato registrado el 2026-12-18; sin mover: la cuenta de Santiago no tiene acceso al tablero)
- Responsable: Santiago Otalora · Inicio: 2026-12-18
- Análisis: APROBADO por Santiago Otalora (2026-12-18), D-1..D-13 con la opción recomendada
- Diseño técnico: APROBADO por Santiago Otalora (2026-12-18): B-1..B-22 y ADR-003 como se proponen, salvo **B-3 → umbral por IP 20 fallos/15 min** (por cuenta se mantiene 5)
- Contrato HTTP de auth/* (§2 «Contrato HTTP») publicado en `origin/feature/multi-tenant` para HU-2.1 (B-20)
- Implementación: terminada (2026-12-18): test 192/192, test:int 96/96, lint, build, db:check ✅; 8 desviaciones menores en §3
- Revisión: 2 — APROBADO (2026-12-18); hallazgos menores de la Revisión 1 corregidos
- Bloqueada por: nada (HU-01 cumple Done salvo el movimiento en Trello)
- Decisión previa (Santiago, 2026-12-18): 2FA TOTP con Google Authenticator, obligatorio para SUPER_ADMIN y ADMIN, reemplaza al PIN en el login. No está en la tarjeta de Trello.

## 1. Análisis

Solicitado por: Santiago Otalora · Fecha: 2026-12-18 · Autor: backend-analista · Estado: **APROBADO** (Santiago, 2026-12-18: todas las decisiones con la opción recomendada)

**Fuente de la tarjeta: NO VERIFICADA EN TRELLO** (sin herramienta/acceso de Trello en la sesión). Los criterios salen de la documentación; son provisionales hasta confirmar la tarjeta (D-12).

### Fuentes de la historia
- Backlog (`origin/integration/frontend-to-develop`, `nomiflex-docs /nomiflex-cerebro-docs/Nomiflex_Sprint_Backlog_Sprint_.md:26`, como "HU-02"): "Como **Super Admin**, quiero iniciar sesión con autenticación segura y código PIN para administrar las empresas y configuraciones globales del SaaS." Prioridad Alta, 🟡 Parcial.
- `docs/audits/2026-12-17-trello-vs-codigo.md:16`: tarjeta en Sprint Backlog, miembros Santiago y Yesid; `SUPER_ADMIN` no existe en el schema.
- HU-2.1 "Interfaz login Super Admin" (frontend, In Progress, Jamh Muñoz): rama `origin/feature/login-super-admin-ui` con "modal 2FA" (no disponible en el clon local).
- `backend/docs/plan-fase-2.md:87`: login, access/refresh, revocación, bootstrap de SUPER_ADMIN, protección de rutas.

### Objetivo de negocio
Autenticación reforzada para SUPER_ADMIN y ADMIN (contraseña + TOTP de Google Authenticator, que reemplaza al PIN) y base de seguridad para el resto de HU: JWT, refresh, revocación, guard global, roles y `companyId` en el token. Cierra SEC-01 y SEC-03 y parte de SEC-04.

### Criterios de aceptación
Etiquetas: [C] confirmado en docs · [P] código anterior/plan, por validar · [D] decisión de Santiago 2026-12-18 · [F] falta información.

**Login y sesión**
1. [D] `POST /api/v1/auth/login` con credenciales + TOTP válidos para usuario `ACTIVE` → 200, access en cuerpo, refresh en cookie.
2. [F] Señalización del segundo factor: un POST con `totpCode` o dos pasos con `challengeToken` (D-2).
3. [D] EMPLOYEE entra con identificador + contraseña, sin 2FA.
4. [P] `PENDING`/`INACTIVE` o empleado inactivo no ingresan.
5. [C] Todo error de login → mismo 401 genérico.
6. [P] `bcrypt.compare` con hash ficticio si el usuario no existe (tiempos parejos).
7. [C] Access JWT 15 min (propuesto) con `sub`, `role`, `companyId` (null SUPER_ADMIN), `employeeId`, `tv`.
8. [C] `POST /auth/refresh` rota; reuso de refresh rotado revoca todas las sesiones.
9. [C] Refresh hasheado (SHA-256) en tabla de sesiones; cookie `httpOnly`, `Secure`, `SameSite`, `path=/api/v1/auth`.
10. [P] `POST /auth/logout` revoca la sesión; existe logout global.
11. [C] `User.tokenVersion` sube al desactivar, cambiar rol, reset de contraseña o reinscribir 2FA; `tv` viejo → 401.
12. [C] Guard JWT global; `@Public()` en register, health, login, refresh y 2FA previo al login; `RolesGuard` + `@Roles()` (sin token 401, rol insuficiente 403).
13. [C] Rate limit y bloqueo en `auth/*` por IP y cuenta, 429 con `Retry-After`; almacén compartido. Valores: D-6.

**2FA TOTP [D]**
14. `POST /auth/2fa/setup` genera secreto, devuelve `otpauth://` (QR) y clave manual; SHA-1, 6 dígitos, 30 s, issuer Nomiflex.
15. `POST /auth/2fa/verify-setup` activa solo con código correcto y entrega códigos de recuperación una sola vez.
16. Secreto cifrado AES-256-GCM (clave de entorno con versión); nunca se devuelve tras enrolar.
17. Tolerancia ±1 paso y anti-replay (último contador usado).
18. Código de 6 dígitos; fallos cuentan para el bloqueo.
19. 8–10 códigos de recuperación de un uso, hasheados.
20. [P] Regenerar códigos o reinscribir exige contraseña + TOTP y revoca sesiones.
21. ADMIN/SUPER_ADMIN sin 2FA activo solo puede enrolarse (flujo: D-3).
22. El PIN no se pide ni verifica en el login.

**SUPER_ADMIN y bootstrap**
23. [C] `SUPER_ADMIN` en `UserRole` (migración aditiva); `companyId = null`.
24. [C/F] Script `npm run bootstrap:super-admin` sin valores por defecto, falla si ya existe, deja `AuditLog`, 2FA pendiente (mecanismo: D-4).
25. [C] Sin autoseed ni credenciales/PIN por defecto.
26. [P] `GET /auth/me`: rol, `companyId`, `employeeId`, estado 2FA; sin secretos.

**Transversales**
27. [C] Sin contraseñas, TOTP, tokens, secretos ni hashes en logs.
28. [P] Auditoría: login ok/fallido, bloqueo, alta/baja 2FA, uso de recuperación, reuso de refresh.
29. [C] DTOs propios y envelope `{ success, data, error }`.
30. [C] Prueba de aislamiento con dos empresas (A-9 de HU-01).

### Reglas de negocio
- Roles SUPER_ADMIN, ADMIN, EMPLOYEE (Coordinador pendiente). Una persona, una empresa; SUPER_ADMIN sin empresa.
- `PENDING`/`INACTIVE` o empleado inactivo no ingresan.
- Login anterior por correo o cédula; la cédula no es única entre empresas (D-9).
- 2FA obligatorio SUPER_ADMIN/ADMIN; EMPLOYEE sin 2FA.
- Rol, `companyId` y `employeeId` solo del JWT.
- Desactivar, cambiar rol o resetear contraseña revoca sesiones.
- Contraseña ≥10 con mayúscula, minúscula y número; bcrypt ≥12.
- Empresa inactiva: D-8.

### No funcionales, seguridad y multitenancy
- Firma JWT con secreto de entorno validado; `algorithms` fijados.
- TOTP con librería auditada (p. ej. `otplib`) o RFC 6238 propio (diseño); comparación en tiempo constante.
- `TOTP_ENCRYPTION_KEY` 32 bytes con `keyVersion`.
- Throttler con almacén compartido + bloqueo por cuenta en BD; `trust proxy` pendiente del despliegue.
- Revocación: `tokenVersion` + tabla de sesiones.
- Repositorios de auth/users con métodos "sin tenant" acotados (búsqueda por correo, único global).
- Sin enumeración (el 409 de correo duplicado de HU-01 se mantiene, riesgo aceptado).
- Refresh en cookie exige CORS con `credentials` y origen explícito.

### Implementación anterior
- Reutilizable: correo en minúsculas, orden de bloqueos por estado, bcrypt compare.
- No portar: autoseed `admin123`/`empleado123`/PIN `2828`; PIN por defecto; mensajes que revelan motivo; JWT 30 días sin revalidación; rate limit en `Map` en memoria; login por cédula sin tenant.
- En `backend/` (HU-01): `PasswordHasher` sin `compare`; `User` con `securityPin`, `companyId` nullable, `UserRole` ADMIN|EMPLOYEE; sin módulos `auth`/`users`.
- Faltan en schema: secreto TOTP cifrado, bandera 2FA, último contador, códigos de recuperación, sesiones, `tokenVersion`, intentos/bloqueo.

### Dependencias
- HU-00 y HU-01 cumplidas (HU-01 Done salvo Trello). No bloqueada.
- Bloquea a HU-04, HU-3.1 y todas las que usan guard/roles/`companyId`.
- Frontend HU-2.1 (modal 2FA): acordar contrato (D-10).
- Migración aditiva; `ALTER TYPE ... ADD VALUE` no reversible.

### Inconsistencias
1. RF-06 (`requirements.md:79`) y `decisions.md` §4 exigen PIN como "2FA administrativo"; la decisión lo reemplaza por TOTP. Actualizar docs o registrar excepción.
2. "2FA" en `decisions.md` §4 significa PIN: ambigüedad de nombre.
3. HU-01 pide y guarda PIN (`AdminDataDto.pin`, `securityPin`) (D-1).
4. El ADMIN de HU-01 queda `ACTIVE` sin 2FA (D-3).
5. El backlog dice "código PIN"; la tarjeta real no está verificada (D-12).
6. Nombre: HU-02 en backlog, HU-2.2 en Trello.
7. Responsables: Trello Santiago y Yesid; `team-progress.md` solo Santiago.
8. `SUPER_ADMIN` no existe en el schema; se crea aquí.
9. Cédula no única pero RF-04 permite login por cédula (D-9).
10. El login del frontend actual pide PIN en modal y usa NextAuth.

### Decisiones para el responsable (recomendada primero)
- **D-1 PIN:** (a) dejar de pedirlo en registro y login; `securityPin` queda en BD (nulo en nuevos) hasta retirar la app Next; actualizar RF-06 y `decisions.md` §4. (b) Conservarlo para acciones sensibles. (c) Pedirlo sin usarlo.
- **D-2 Flujo:** (a) dos pasos: `POST /auth/login` → `challengeToken` 5 min + `mfaRequired`; `POST /auth/login/2fa`. (b) Un solo POST con `totpCode` opcional.
- **D-3 Enrolamiento:** (a) tras contraseña correcta sin 2FA, token de enrolamiento de 10 min solo para setup/verify-setup. (b) Sesión limitada. (c) Enrolar en el registro de HU-01.
- **D-4 Bootstrap SUPER_ADMIN:** (a) script CLI con correo/contraseña por entorno o prompt, falla si existe, 2FA en el primer login. (b) Contraseña temporal aleatoria. (c) El script enrola e imprime QR.
- **D-5 Pérdida del autenticador:** (a) 10 códigos de recuperación + reset de 2FA de ADMIN por SUPER_ADMIN con auditoría. (b) Reset del SUPER_ADMIN solo por CLI.
- **D-6 Rate limit:** 5 intentos/15 min por IP y cuenta; bloqueo 15 min tras 5 fallos; almacén BD o Redis.
- **D-7 Sesión:** access 15 min, refresh 7 días rotado; SUPER_ADMIN 1–2 días.
- **D-8 Empresa inactiva:** login negado salvo SUPER_ADMIN.
- **D-9 Identificador:** solo correo.
- **D-10 Frontend:** coordinar con HU-2.1 y publicar contrato de `auth/*` antes de implementar (login directo vs NextAuth).
- **D-11 Tokens en navegador:** refresh en cookie `httpOnly`, access en memoria.
- **D-12 Trello:** confirmar la tarjeta real y añadir el 2FA (backend y frontend).
- **D-13 Coordinador:** en HU-04; `@Roles()` extensible.

### Fuera de alcance
- HU-04: invitaciones, aprobar `PENDING`, reset de contraseña por admin, crear EMPLOYEE, activación de un uso, Coordinador.
- Panel/CRUD de empresas (RF-03), recuperación de contraseña por correo, verificación de correo, OAuth/reCAPTCHA, 2FA para EMPLOYEE, WebAuthn, frontend (HU-2.1), sedes (HU-3.1).

### Archivos revisados
`backend/AGENTS.md`, `backend/memory.md`, `backend/docs/plan-fase-2.md`, `backend/docs/integracion-frontend.md`, `backend/docs/hu/HU-01.md`, `backend/docs/development/team-progress.md`, `backend/prisma/schema.prisma`, `backend/src/common/application/password-hasher.ts`; en `origin/integration/frontend-to-develop`: `src/lib/auth.ts`, `src/proxy.ts`, `docs/product/requirements.md`, `docs/engineering/decisions.md`, `docs/status/open-questions.md`, `docs/audits/backend/2026-12-17-api-security-review.md`, `docs/audits/2026-12-17-trello-vs-codigo.md`, backlog del sprint.
## 2. Diseño técnico — HU-2.2

Autor: backend-arquitecto · Solicitado por: Santiago Otalora · Fecha: 2026-12-18 · Estado: **pendiente de aprobación**.
Respeta D-01..D-08, las decisiones de HU-01 (A-1..A-17) y D-1..D-13 del §1 (todas en la opción recomendada).
ADR asociado (estado "Propuesta"): `backend/docs/adr/ADR-003-autenticacion-2fa.md` (librerías, cifrado, almacén de intentos).

### 0. Hechos verificados que condicionan el diseño (2026-12-18)
| # | Hecho | Consecuencia |
|---|---|---|
| H1 | npm: `@nestjs/jwt` 12.0.5 (ESM, peer Nest ^12); `otplib` 13.6.0 (ESM/CJS, `verify` con `epochTolerance` y `afterTimeStep`, secreto ≥16 bytes); `cookie-parser` 1.4.7; `@types/cookie-parser` 1.4.10. | Librerías y versiones exactas de ADR-003. |
| H2 | `@nest-lab/throttler-storage-redis` 1.2.0 solo declara Nest ≤11; no hay Redis ni Docker; despliegue sin decidir. | Almacén de intentos en PostgreSQL (D-6, B-2). |
| H3 | `UserRole` = `ADMIN, EMPLOYEE`; `User` ya tiene `companyId` nullable, `securityPin`, `employeeId @unique`; `User.email` único global y sensible a mayúsculas (H7 de HU-01). | `ALTER TYPE ... ADD VALUE 'SUPER_ADMIN'` al final del enum; búsqueda de correo sin distinguir mayúsculas. |
| H4 | La app Next usa la misma BD (D-07) con un cliente Prisma que no conoce `SUPER_ADMIN`: leer una fila con ese rol desde la app Next lanzaría error de enum. | El bootstrap no se ejecuta en la BD compartida hasta coordinar (B-15). |
| H5 | `DomainErrorKind` solo tiene `VALIDATION`/`CONFLICT`; el filtro no envía `Retry-After`; `PasswordHasher` no tiene `compare` y está vinculado dentro de `CompaniesModule`. | Se amplían en `common/` (afecta a ambos integrantes, B-22). |
| H6 | `RegisterCompanyUseCase` hashea y guarda el PIN; `AdminDataDto.pin` es obligatorio; los tests de HU-01 lo exigen. | D-1: se elimina del DTO, comando, puerto, repositorio y tests (ver "Impacto en HU-01"). |
| H7 | `AuditLog` tiene `userId String?`, `action`, `resource`, `ipAddress`, `companyId?`. | Auditoría de auth sin tabla nueva. |
| H8 | `test/setup-env.ts` desactiva `RATE_LIMIT_ENABLED`; `resetDatabase` trunca una lista fija de tablas. | Se añaden secretos de prueba y las tablas nuevas al `TRUNCATE`. |

### Visión general del flujo
```
POST /auth/login {email,password}
 ├─ EMPLOYEE válido ...................... 200 sesión (access en cuerpo + cookie refresh)
 ├─ ADMIN/SUPER_ADMIN con 2FA activo ..... 200 { mfaRequired: true, challengeToken (5 min) }
 │     └─ POST /auth/login/2fa {challengeToken, totpCode | recoveryCode} → 200 sesión
 └─ ADMIN/SUPER_ADMIN sin 2FA ............ 200 { mfaEnrollmentRequired: true, enrollmentToken (10 min) }
       ├─ POST /auth/2fa/setup {enrollmentToken} → otpauth:// + clave manual
       └─ POST /auth/2fa/verify-setup {enrollmentToken, totpCode} → 200 sesión + 10 códigos de recuperación
POST /auth/refresh (cookie) → rota · POST /auth/logout (cookie) · POST /auth/logout-all · GET /auth/me
```

### Módulos y archivos (por capa)

#### Estructura (solo lo que crea o modifica HU-2.2)
```
backend/
├── .env.example                                   # MOD: variables nuevas (valores ficticios)
├── eslint.config.mjs                              # MOD: @nestjs/jwt, otplib, cookie-parser, node:crypto prohibidos en domain/ y application/
├── package.json                                   # MOD: 3 deps + 1 devDep; scripts bootstrap:super-admin y reset-2fa:super-admin
├── prisma/schema.prisma                           # MOD: SUPER_ADMIN, campos de User, RefreshToken, RecoveryCode, AuthRateLimit
├── prisma/migrations/20261218150000_add_auth_two_factor/migration.sql   # NUEVA, aditiva
├── src/
│   ├── app.module.ts                              # MOD: importa AuthModule y PasswordHasherModule
│   ├── app.setup.ts                               # MOD: cookie-parser, trust proxy, addBearerAuth en Swagger
│   ├── config/env.validation.ts (+ spec)          # MOD: variables nuevas
│   ├── common/
│   │   ├── domain/domain-error.ts                 # MOD: kinds UNAUTHENTICATED/FORBIDDEN/NOT_FOUND/TOO_MANY_REQUESTS + retryAfterSeconds
│   │   ├── domain/role.ts                         # NUEVO: ROLES y type Role
│   │   ├── domain/password-policy.ts (+ spec)     # NUEVO: política de contraseña movida del DTO de HU-01 (2.º uso: script de bootstrap)
│   │   ├── application/actor.ts                   # NUEVO: interface Actor
│   │   ├── application/password-hasher.ts         # MOD: + compare()
│   │   ├── infrastructure/bcrypt-password-hasher.ts (+ spec)  # MOD: compare con hash ficticio
│   │   ├── infrastructure/password-hasher.module.ts           # NUEVO: @Global, provee PasswordHasher (2 módulos lo usan)
│   │   └── presentation/
│   │       ├── all-exceptions.filter.ts (+ spec)  # MOD: kinds nuevos y cabecera Retry-After
│   │       ├── public.decorator.ts                # NUEVO: @Public()
│   │       ├── roles.decorator.ts                 # NUEVO: @Roles(...roles)
│   │       └── current-actor.decorator.ts         # NUEVO: @CurrentActor()
│   ├── modules/
│   │   ├── health/presentation/health.controller.ts          # MOD: @Public()
│   │   ├── companies/...                                      # MOD: quitar PIN (D-1), @Public() en register
│   │   └── auth/
│   │       ├── domain/
│   │       │   ├── auth-user.ts                   # tipos LoginCandidate y ActorState
│   │       │   ├── login-policy.ts (+ spec)       # canLogIn(), requiresTwoFactor()
│   │       │   ├── auth-limits.ts                 # constantes D-6 y D-7
│   │       │   ├── recovery-code.ts (+ spec)      # formato y normalización
│   │       │   ├── auth-errors.ts
│   │       │   ├── auth-user.repository.ts        # puerto
│   │       │   ├── refresh-token.repository.ts    # puerto
│   │       │   ├── login-attempts.repository.ts   # puerto
│   │       │   └── auth-audit-log.ts              # puerto
│   │       ├── application/
│   │       │   ├── auth-tokens.ts                 # puerto: firma/verificación JWT
│   │       │   ├── totp.ts                        # puerto: TOTP
│   │       │   ├── totp-secret-cipher.ts          # puerto: cifrado del secreto
│   │       │   ├── opaque-tokens.ts               # puerto: refresh token, códigos, SHA-256
│   │       │   ├── session-issuer.service.ts (+ spec)
│   │       │   ├── totp-checker.service.ts (+ spec)
│   │       │   ├── login.use-case.ts (+ spec)
│   │       │   ├── complete-mfa-login.use-case.ts (+ spec)
│   │       │   ├── start-totp-enrollment.use-case.ts (+ spec)
│   │       │   ├── confirm-totp-enrollment.use-case.ts (+ spec)
│   │       │   ├── refresh-session.use-case.ts (+ spec)
│   │       │   ├── logout.use-case.ts (+ spec)
│   │       │   ├── logout-all.use-case.ts (+ spec)
│   │       │   ├── get-current-user.use-case.ts (+ spec)
│   │       │   ├── regenerate-recovery-codes.use-case.ts (+ spec)
│   │       │   ├── reset-own-two-factor.use-case.ts (+ spec)
│   │       │   ├── reset-admin-two-factor.use-case.ts (+ spec)
│   │       │   └── authenticate-access-token.use-case.ts (+ spec)
│   │       ├── infrastructure/
│   │       │   ├── prisma-auth-user.repository.ts (+ spec)
│   │       │   ├── prisma-refresh-token.repository.ts
│   │       │   ├── prisma-login-attempts.repository.ts
│   │       │   ├── prisma-auth-audit-log.ts
│   │       │   ├── jwt-auth-tokens.ts (+ spec)
│   │       │   ├── otplib-totp.ts (+ spec)
│   │       │   ├── aes-gcm-totp-secret-cipher.ts (+ spec)
│   │       │   └── node-opaque-tokens.ts (+ spec)
│   │       ├── presentation/
│   │       │   ├── auth.controller.ts
│   │       │   ├── two-factor.controller.ts
│   │       │   ├── refresh-cookie.ts (+ spec)
│   │       │   ├── guards/jwt-auth.guard.ts (+ spec)
│   │       │   ├── guards/roles.guard.ts (+ spec)
│   │       │   └── dto/ (ver "presentation")
│   │       └── auth.module.ts
│   └── scripts/
│       ├── cli.ts                                 # NUEVO: createPrisma(), arg(), promptHidden() (3 scripts lo usan)
│       ├── bootstrap-super-admin.ts               # NUEVO (D-4)
│       ├── reset-super-admin-2fa.ts               # NUEVO (D-5)
│       └── backfill-default-company.ts            # MOD: usa cli.ts (sin cambio de comportamiento)
└── test/
    ├── setup-env.ts                               # MOD: secretos ficticios de prueba
    ├── helpers/test-prisma.ts                     # MOD: TRUNCATE incluye RefreshToken, RecoveryCode, AuthRateLimit
    ├── helpers/auth-flow.ts                       # NUEVO: registrar empresa, enrolar 2FA y loguear (genera TOTP con otplib)
    ├── helpers/super-admin.ts                     # NUEVO: crea SUPER_ADMIN en BD de prueba (sin script)
    ├── auth-login.int-spec.ts
    ├── auth-two-factor.int-spec.ts
    ├── auth-session.int-spec.ts
    ├── auth-guards.int-spec.ts
    ├── auth-tenancy.int-spec.ts                   # dos empresas (criterio 30)
    ├── auth-rate-limit.int-spec.ts                # RATE_LIMIT_ENABLED=true (vi.hoisted, como rate-limit.int-spec)
    └── companies-register.int-spec.ts             # MOD: sin PIN, campo pin → 400
```
No se crea módulo `users`: HU-2.2 solo necesita leer y actualizar credenciales (lo hace `auth`); el CRUD de usuarios es de HU-04 (AGENTS §3.3).

#### Común (`common/`) — afecta a todos los módulos
- **`domain/role.ts`**: `export const ROLES = ['SUPER_ADMIN', 'ADMIN', 'EMPLOYEE'] as const; export type Role = (typeof ROLES)[number];`. Coincide 1:1 con el enum Prisma `UserRole`. Añadir COORDINATOR en HU-04 es añadir un valor aquí y en el enum (D-13): `@Roles()` recibe `Role[]`.
- **`domain/domain-error.ts`**: `DomainErrorKind = 'VALIDATION' | 'CONFLICT' | 'UNAUTHENTICATED' | 'FORBIDDEN' | 'NOT_FOUND' | 'TOO_MANY_REQUESTS'`; propiedad opcional `readonly retryAfterSeconds?: number` (solo `TOO_MANY_REQUESTS`).
- **`domain/password-policy.ts`**: `PASSWORD_MIN_LENGTH = 10`, `PASSWORD_MAX_LENGTH = 64`, `PASSWORD_PATTERN` (mayúscula, minúscula, número) e `isStrongPassword(value)`. El DTO de registro (HU-01) importa las constantes en vez de duplicarlas; el script de bootstrap usa `isStrongPassword` (segundo uso, previsto en HU-01 §2).
- **`application/actor.ts`**: `interface Actor { userId: string; role: Role; companyId: string | null; employeeId: string | null }`. Invariante: `companyId === null` ⇔ `role === 'SUPER_ADMIN'`.
- **`application/password-hasher.ts`**: `abstract hash(plain): Promise<string>` y `abstract compare(plain: string, hash: string | null): Promise<boolean>`. Con `hash === null` compara contra un hash ficticio interno y devuelve `false` (tiempos parejos, criterio 6).
- **`infrastructure/bcrypt-password-hasher.ts`**: `compare` con `bcrypt.compare`; el hash ficticio es una constante bcrypt de coste 12 generada una vez (no un secreto). Verifica hashes heredados de la app Next (coste ≤ 12).
- **`infrastructure/password-hasher.module.ts`**: `@Global() @Module({ providers: [{ provide: PasswordHasher, useClass: BcryptPasswordHasher }], exports: [PasswordHasher] })`. `CompaniesModule` deja de declararlo (previsto en HU-01 §2).
- **`presentation/public.decorator.ts`**: `IS_PUBLIC_KEY` + `Public = () => SetMetadata(IS_PUBLIC_KEY, true)`.
- **`presentation/roles.decorator.ts`**: `ROLES_KEY` + `Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles)`.
- **`presentation/current-actor.decorator.ts`**: `createParamDecorator` que devuelve `request.actor` (puesto por el guard); si falta lanza `UnauthorizedException` (defensa ante una ruta `@Public()` que lo use por error).
- **`presentation/all-exceptions.filter.ts`**: mapa `UNAUTHENTICATED→401`, `FORBIDDEN→403`, `NOT_FOUND→404`, `TOO_MANY_REQUESTS→429`; si `retryAfterSeconds` existe, `res.setHeader('Retry-After', String(n))`. El log de 500 sigue sin cuerpo de la petición (contraseñas, códigos TOTP, tokens).
- **`app.setup.ts`** (orden): prefijo; `app.set('trust proxy', TRUST_PROXY)` (solo si > 0, vía `app.getHttpAdapter().getInstance()`); helmet; CORS (ya con `credentials: true`); **`app.use(cookieParser())`**; pipes; filtro; interceptor; Swagger con `.addBearerAuth()`.
- **`app.module.ts`**: importa `PasswordHasherModule` y `AuthModule`. El `ThrottlerGuard` global sigue primero; `AuthModule` registra `JwtAuthGuard` y luego `RolesGuard` como `APP_GUARD`.

#### `auth` — domain
- **`auth-user.ts`**:
  ```ts
  export interface LoginCandidate {           // proyección para el login; nunca sale de application
    id: string; email: string; passwordHash: string; role: Role; status: 'PENDING' | 'ACTIVE' | 'INACTIVE';
    companyId: string | null; companyActive: boolean | null; employeeId: string | null; employeeActive: boolean | null;
    tokenVersion: number; totpEnabled: boolean; totpSecretEncrypted: string | null; totpLastUsedStep: number | null;
  }
  export type ActorState = Omit<LoginCandidate, 'passwordHash' | 'totpSecretEncrypted' | 'totpLastUsedStep'>;
  ```
- **`login-policy.ts`** (puro):
  - `canLogIn(u)`: `status === 'ACTIVE'`; si `role === 'SUPER_ADMIN'` ⇒ `companyId === null`; si no ⇒ `companyId !== null && companyActive === true` (D-8; filas heredadas sin `companyId` no entran, B-18); si `employeeId !== null` ⇒ `employeeActive === true`.
  - `requiresTwoFactor(role)`: `role === 'SUPER_ADMIN' || role === 'ADMIN'`.
- **`auth-limits.ts`**: `ACCESS_TOKEN_TTL_S = 900`; `REFRESH_TTL_S = 7 * 86400`; `SUPER_ADMIN_REFRESH_TTL_S = 86400` (D-7); `MFA_CHALLENGE_TTL_S = 300` (D-2); `ENROLLMENT_TTL_S = 600` (D-3); `MAX_FAILURES = 5`, `FAILURE_WINDOW_S = 900`, `LOCK_S = 900` (D-6); `RECOVERY_CODE_COUNT = 10` (D-5); `refreshTtlFor(role)`.
- **`recovery-code.ts`**: formato `XXXX-XXXX-XXXX-XXXX` (16 caracteres Base32 RFC 4648, 80 bits); `normalizeRecoveryCode(raw)` quita espacios y guiones y pasa a mayúsculas; `RECOVERY_CODE_INPUT_PATTERN` para el DTO.
- **`auth-errors.ts`** (extienden `DomainError`):

  | Clase | kind | code | Mensaje |
  |---|---|---|---|
  | `InvalidCredentialsError` | UNAUTHENTICATED | `INVALID_CREDENTIALS` | "Credenciales inválidas" |
  | `InvalidMfaStepError` | UNAUTHENTICATED | `INVALID_MFA_STEP` | "Código inválido o verificación expirada. Inicia sesión de nuevo." |
  | `InvalidSessionError` | UNAUTHENTICATED | `INVALID_SESSION` | "Sesión inválida o expirada" |
  | `TooManyAttemptsError(retryAfterSeconds)` | TOO_MANY_REQUESTS | `TOO_MANY_ATTEMPTS` | "Demasiados intentos fallidos. Intenta de nuevo en N minutos." |
  | `InvalidStepUpError` | VALIDATION | `INVALID_STEP_UP` | "Contraseña o código de verificación inválidos" |
  | `TwoFactorAlreadyEnabledError` | CONFLICT | `TWO_FACTOR_ALREADY_ENABLED` | "La verificación en dos pasos ya está activa" |
  | `TwoFactorSetupMissingError` | VALIDATION | `TWO_FACTOR_SETUP_MISSING` | "Primero genera el código QR" |
  | `AdminUserNotFoundError` | NOT_FOUND | `ADMIN_USER_NOT_FOUND` | "Usuario no encontrado" |
- **`auth-user.repository.ts`** (puerto; métodos sin `companyId` por diseño, B-13):
  ```ts
  export abstract class AuthUserRepository {
    /** Correo ya normalizado; compara sin mayúsculas. Si hay 0 o >1 coincidencias devuelve null. */
    abstract findLoginCandidateByEmail(email: string): Promise<LoginCandidate | null>;
    abstract findLoginCandidateById(userId: string): Promise<LoginCandidate | null>;
    abstract findActorState(userId: string): Promise<ActorState | null>;
    /** Guarda el secreto pendiente (2FA aún inactivo). Falla si ya está activo. */
    abstract savePendingTotpSecret(userId: string, encrypted: string): Promise<void>;
    /** Anti-replay: actualiza totpLastUsedStep solo si step es mayor. false = código ya usado. */
    abstract markTotpStepUsed(userId: string, step: number): Promise<boolean>;
    /** Transacción: totpEnabledAt=now, totpLastUsedStep=step, tokenVersion++, reemplaza códigos. Devuelve tokenVersion nueva. */
    abstract enableTotp(userId: string, step: number, recoveryCodeHashes: string[]): Promise<number>;
    abstract replaceRecoveryCodes(userId: string, hashes: string[]): Promise<void>;
    /** Marca usado (usedAt) si existe y no está usado. */
    abstract consumeRecoveryCode(userId: string, codeHash: string): Promise<boolean>;
    abstract countUnusedRecoveryCodes(userId: string): Promise<number>;
    /** Transacción: borra secreto y códigos, totpEnabledAt=null, tokenVersion++, revoca todos los refresh. */
    abstract resetTwoFactor(userId: string): Promise<void>;
    /** Transacción: tokenVersion++ y revoca todos los refresh. */
    abstract revokeAllSessions(userId: string): Promise<void>;
  }
  ```
- **`refresh-token.repository.ts`**:
  ```ts
  export interface StoredRefreshToken { id: string; userId: string; familyId: string; expiresAt: Date; rotatedAt: Date | null; revokedAt: Date | null }
  export abstract class RefreshTokenRepository {
    abstract create(data: { userId: string; familyId: string; tokenHash: string; expiresAt: Date; ipAddress: string | null; userAgent: string | null }): Promise<void>;
    abstract findByHash(tokenHash: string): Promise<StoredRefreshToken | null>;
    /** Transacción: marca rotatedAt en el actual SOLO si sigue vigente (updateMany count=1) y crea el nuevo con el mismo familyId y expiresAt. false = carrera/reuso. */
    abstract rotate(currentId: string, next: { tokenHash: string; ipAddress: string | null; userAgent: string | null }): Promise<boolean>;
    abstract revokeFamily(familyId: string): Promise<void>;
  }
  ```
- **`login-attempts.repository.ts`**:
  ```ts
  export interface AttemptKeys { ip: string; email: string | null }
  export abstract class LoginAttemptsRepository {
    /** Segundos restantes del bloqueo más largo entre IP y cuenta; 0 si no hay bloqueo. */
    abstract blockedForSeconds(keys: AttemptKeys, now: Date): Promise<number>;
    /** true si este fallo provocó un bloqueo nuevo (para auditar AUTH_LOCKED). */
    abstract recordFailure(keys: AttemptKeys, now: Date): Promise<boolean>;
    /** Tras un login completo: borra el contador de la cuenta (no el de la IP) y filas viejas (> 1 día). */
    abstract clearAccount(email: string, now: Date): Promise<void>;
  }
  ```
- **`auth-audit-log.ts`**: `abstract record(e: { action: AuthAuditAction; userId: string | null; companyId: string | null; ipAddress: string | null; actorUserId?: string })`. Acciones: `AUTH_LOGIN_SUCCESS`, `AUTH_LOGIN_FAILED`, `AUTH_LOCKED`, `AUTH_2FA_ENABLED`, `AUTH_2FA_RESET`, `AUTH_RECOVERY_CODE_USED`, `AUTH_RECOVERY_CODES_REGENERATED`, `AUTH_REFRESH_REUSE`, `AUTH_LOGOUT_ALL`, `SUPER_ADMIN_BOOTSTRAP` (criterio 28). Nunca guarda correo intentado, contraseña, código ni token.

#### `auth` — application
Puertos técnicos (clases abstractas, implementados en infrastructure):
- **`auth-tokens.ts`**:
  ```ts
  export interface AccessClaims { sub: string; role: Role; companyId: string | null; employeeId: string | null; tv: number }
  export type MfaPurpose = 'mfa-challenge' | 'mfa-enrollment';
  export abstract class AuthTokens {
    abstract signAccess(claims: AccessClaims): Promise<string>;              // exp = ACCESS_TOKEN_TTL_S
    abstract verifyAccess(token: string): Promise<AccessClaims | null>;      // null si firma/exp/aud/iss inválidos
    abstract signMfa(purpose: MfaPurpose, sub: string, tv: number): Promise<string>;
    abstract verifyMfa(purpose: MfaPurpose, token: string): Promise<{ sub: string; tv: number } | null>;
  }
  ```
- **`totp.ts`**: `generateSecret(): string` (Base32, 20 bytes); `keyUri(accountEmail, secret): string` (`otpauth://totp/Nomiflex:<correo>?secret=…&issuer=Nomiflex&algorithm=SHA1&digits=6&period=30`); `verify(secret, code, afterStep: number | null): Promise<number | null>` (devuelve el paso usado o `null`).
- **`totp-secret-cipher.ts`**: `encrypt(plain, userId): string`; `decrypt(payload, userId): string` (lanza si la etiqueta GCM no valida).
- **`opaque-tokens.ts`**: `newRefreshToken(): { token: string; hash: string }`; `newRecoveryCodes(n): string[]` (formato de `recovery-code.ts`); `sha256(value): string`.

Servicios de aplicación (≥2 usos cada uno, AGENTS §3.3):
- **`session-issuer.service.ts`** — `issue(user: ActorState, ctx: { ip, userAgent }): Promise<IssuedSession>`; `IssuedSession = { accessToken, expiresIn: 900, refreshToken, refreshExpiresAt, user: AuthUserView }`. Crea `RefreshToken` con `familyId` nuevo (UUID) y `expiresAt = now + refreshTtlFor(role)`; firma el access con `tv` actual. Usado por login (EMPLOYEE), login/2fa, verify-setup y refresh (este último solo firma el access).
- **`totp-checker.service.ts`** — `check(user: LoginCandidate, code): Promise<boolean>`: descifra el secreto, `totp.verify(secret, code, user.totpLastUsedStep)`, y si devuelve paso llama `markTotpStepUsed` (false ⇒ replay ⇒ `false`). Usado por login/2fa, regenerar códigos, autoreset y reset por SUPER_ADMIN.

Casos de uso (entrada → salida; errores):
| Archivo | Entrada | Salida | Pasos clave | Errores |
|---|---|---|---|---|
| `login.use-case.ts` | `{ email, password, ip, userAgent }` | `{ kind: 'SESSION', session } \| { kind: 'MFA_REQUIRED', challengeToken } \| { kind: 'ENROLLMENT_REQUIRED', enrollmentToken }` | 1) `blockedForSeconds({ip, email})` > 0 ⇒ 429; 2) `findLoginCandidateByEmail`; 3) `hasher.compare(password, cand?.passwordHash ?? null)` **siempre**; 4) falla si no existe, clave errónea o `!canLogIn` ⇒ `recordFailure`, audit `AUTH_LOGIN_FAILED` (y `AUTH_LOCKED` si quedó bloqueada) ⇒ 401; 5) EMPLOYEE ⇒ `clearAccount`, `issue`, audit éxito; 6) admin con 2FA ⇒ `signMfa('mfa-challenge')`; 7) admin sin 2FA ⇒ `signMfa('mfa-enrollment')`. En 6 y 7 **no** se limpia el contador (B-4). | `TooManyAttemptsError`, `InvalidCredentialsError` |
| `complete-mfa-login.use-case.ts` | `{ challengeToken, totpCode? , recoveryCode?, ip, userAgent }` | `IssuedSession` | `blockedForSeconds({ip, email:null})`; `verifyMfa('mfa-challenge')` ⇒ null ⇒ `recordFailure({ip})` + 401; cargar candidato; `tv` distinto, `!canLogIn` o 2FA inactivo ⇒ 401; `blockedForSeconds({ip, email})`; TOTP con `TotpChecker` o código con `consumeRecoveryCode(sha256(normalize))`; fallo ⇒ `recordFailure({ip, email})` + 401; éxito ⇒ `clearAccount`, `issue`, audit (`AUTH_RECOVERY_CODE_USED` si aplica). | `TooManyAttemptsError`, `InvalidMfaStepError` |
| `start-totp-enrollment.use-case.ts` | `{ enrollmentToken, ip }` | `{ otpauthUri, manualEntryKey }` | `verifyMfa('mfa-enrollment')`; candidato con `tv` igual, `canLogIn`, `requiresTwoFactor`, 2FA inactivo (si activo ⇒ 409); `generateSecret`; `savePendingTotpSecret(encrypt)` (sobrescribe un secreto pendiente anterior). | `InvalidMfaStepError`, `TwoFactorAlreadyEnabledError` |
| `confirm-totp-enrollment.use-case.ts` | `{ enrollmentToken, totpCode, ip, userAgent }` | `{ session: IssuedSession, recoveryCodes: string[] }` | como arriba + `blockedForSeconds`; sin secreto pendiente ⇒ `TwoFactorSetupMissingError`; `totp.verify(secret, code, null)` falla ⇒ `recordFailure` + 401; `newRecoveryCodes(10)`; `enableTotp(userId, step, hashes)` (tv++); recargar `ActorState`; `clearAccount`; `issue`; audit `AUTH_2FA_ENABLED`. Los códigos en claro solo existen en esta respuesta (criterio 15). | `InvalidMfaStepError`, `TwoFactorSetupMissingError`, `TwoFactorAlreadyEnabledError`, `TooManyAttemptsError` |
| `refresh-session.use-case.ts` | `{ refreshToken, ip, userAgent }` | `IssuedSession` (refresh nuevo, mismo `refreshExpiresAt`) | `findByHash(sha256)`; inexistente o expirado ⇒ 401; `rotatedAt` presente ⇒ **reuso**: `revokeAllSessions(userId)` + audit `AUTH_REFRESH_REUSE` ⇒ 401; `revokedAt` sin `rotatedAt` (logout, reset) ⇒ 401 sin afectar otras sesiones (desviación 1 aceptada); `findActorState` + `canLogIn` falla ⇒ `revokeFamily` ⇒ 401; `rotate` false ⇒ trato de reuso; firmar access. | `InvalidSessionError` |
| `logout.use-case.ts` | `{ refreshToken \| null }` | `void` | si existe la fila ⇒ `revokeFamily`. Idempotente. | — |
| `logout-all.use-case.ts` | `Actor`, ip | `void` | `revokeAllSessions` (tv++) + audit. | — |
| `get-current-user.use-case.ts` | `Actor` | `{ id, email, role, companyId, employeeId, twoFactorEnabled, recoveryCodesRemaining }` | `findActorState` + `countUnusedRecoveryCodes`. | `InvalidSessionError` si desapareció |
| `regenerate-recovery-codes.use-case.ts` | `Actor`, `{ password, totpCode }`, ip | `string[]` (10) | `@Roles(ADMIN, SUPER_ADMIN)`; candidato por id; `compare` + `TotpChecker`; fallo ⇒ `recordFailure({ip, email})` + 400; `replaceRecoveryCodes`; audit. No revoca sesiones (B-10). | `InvalidStepUpError`, `TooManyAttemptsError` |
| `reset-own-two-factor.use-case.ts` | `Actor`, `{ password, totpCode }`, ip | `void` | igual verificación; `resetTwoFactor` (tv++, revoca todo); audit. El próximo login entra por enrolamiento (criterio 20). | `InvalidStepUpError`, `TooManyAttemptsError` |
| `reset-admin-two-factor.use-case.ts` | `Actor` (SUPER_ADMIN), `{ targetUserId, totpCode }`, ip | `void` | `TotpChecker` sobre el propio SUPER_ADMIN (step-up, B-12); objetivo con `role === 'ADMIN'`, si no existe o no es ADMIN ⇒ 404; `resetTwoFactor(target)`; audit con `actorUserId` y `companyId` del objetivo (D-5). | `InvalidStepUpError`, `AdminUserNotFoundError` |
| `authenticate-access-token.use-case.ts` | `token` | `Actor` | `verifyAccess` null ⇒ 401; `findActorState(sub)`; null, `tv` distinto o `!canLogIn` ⇒ 401; el `Actor` se construye con los valores de BD (iguales a los claims si `tv` coincide). Una consulta por PK por petición (B-5). | `InvalidSessionError` |

#### `auth` — infrastructure
- **`prisma-auth-user.repository.ts`**: `findLoginCandidateByEmail` = `findMany({ where: { email: { equals, mode: 'insensitive' } }, take: 2, select: {...} })` (≠1 ⇒ null; nunca `contains`, AGENTS §8.1). `select` explícito con `company: { select: { isActive } }` y `employee: { select: { isActive } }`. `markTotpStepUsed` = `updateMany({ where: { id, OR: [{ totpLastUsedStep: null }, { totpLastUsedStep: { lt: step } }] } })` ⇒ `count === 1`. `savePendingTotpSecret` = `updateMany({ where: { id, totpEnabledAt: null } })` (0 ⇒ `TwoFactorAlreadyEnabledError`). `enableTotp`/`resetTwoFactor`/`revokeAllSessions` en `$transaction` interactiva; `enableTotp` condiciona `totpEnabledAt: null` (doble confirmación concurrente ⇒ 409).
- **`prisma-refresh-token.repository.ts`**: `rotate` en `$transaction`: `updateMany({ where: { id, rotatedAt: null, revokedAt: null, expiresAt: { gt: now } }, data: { rotatedAt: now } })`; `count === 0` ⇒ `false`; si no, `create` con `familyId` y `expiresAt` del actual. `revokeFamily` = `updateMany({ where: { familyId, revokedAt: null } })`.
- **`prisma-login-attempts.repository.ts`**: claves `ip:<ip>` y `acct:<sha256(correo normalizado)>` (no guarda correos en claro y cubre correos inexistentes, B-4). `recordFailure` = un `$executeRaw` por clave con `INSERT … ON CONFLICT ("key") DO UPDATE` que: reinicia el contador si `windowStartedAt < now − 15 min`; suma 1; si llega a 5 fija `lockedUntil = now + 15 min` y pone `failures = 0`. `now` llega como parámetro (pruebas con reloj falso). `blockedForSeconds` = `findMany({ where: { key: { in } } })`. Si `RATE_LIMIT_ENABLED=false` (solo fuera de producción) el adaptador no bloquea ni cuenta (B-2).
- **`prisma-auth-audit-log.ts`**: `auditLog.create` con `resource = 'User:<id>'` o `'Auth:login'` si el usuario no existe; `newValues` solo con `{ actorUserId }` cuando aplica.
- **`jwt-auth-tokens.ts`**: dos `JwtService` (`@nestjs/jwt`) construidos en el módulo con `JWT_ACCESS_SECRET` y `JWT_MFA_SECRET`; `signOptions: { algorithm: 'HS256', issuer: 'nomiflex-api', audience: 'nomiflex-api' | 'nomiflex-mfa', expiresIn }`; `verifyOptions: { algorithms: ['HS256'], issuer, audience }`. `verifyMfa` exige además `purpose` igual. Cualquier excepción de verificación ⇒ `null`. Valida la forma de los claims (`role ∈ ROLES`, `tv` entero) antes de devolverlos.
- **`otplib-totp.ts`**: `generateSecret({ length: 20 })` (o la opción equivalente de v13, la verifica el implementador), `generateURI({ issuer: 'Nomiflex', label: email, secret })`, `verify({ secret, token, epochTolerance: 30, afterTimeStep: afterStep ?? undefined })` ⇒ `result.valid ? result.timeStep : null`. Código con formato distinto de `^\d{6}$` ⇒ `null` sin llamar a la librería. Si la v13 de nivel superior no acepta `afterTimeStep`, se usa `@otplib/totp` (misma versión) y se anota; el anti-replay en BD (`markTotpStepUsed`) queda igual.
- **`aes-gcm-totp-secret-cipher.ts`**: `createCipheriv('aes-256-gcm', key, iv12)`, `setAAD(Buffer.from(userId))`, salida `v<version>.<iv>.<tag>.<ct>` en base64url. `decrypt` parsea la versión; si no coincide con `TOTP_ENCRYPTION_KEY_VERSION` lanza error (rotación de clave = HU futura; la versión ya queda guardada para permitirla).
- **`node-opaque-tokens.ts`**: `randomBytes(32).toString('base64url')`; códigos con `randomBytes(10)` codificados en Base32 (16 caracteres) y agrupados de 4; `createHash('sha256').update(v).digest('hex')`.

#### `auth` — presentation
- **`guards/jwt-auth.guard.ts`** (`APP_GUARD`): si el handler o la clase tienen `@Public()` ⇒ deja pasar. Si no: lee `Authorization: Bearer <token>` (sin cabecera ⇒ `UnauthorizedException('No autenticado')`), ejecuta `AuthenticateAccessTokenUseCase` y guarda `request.actor`. Error ⇒ 401 "Sesión inválida o expirada".
- **`guards/roles.guard.ts`** (`APP_GUARD`, después del JWT): sin `@Roles()` ⇒ cualquier autenticado; con `@Roles()` y rol fuera ⇒ `ForbiddenException('No tienes permisos para realizar esta acción')` (403).
- **`refresh-cookie.ts`**: `REFRESH_COOKIE = 'nomiflex_rt'`; `setRefreshCookie(res, token, expiresAt, config)` ⇒ `res.cookie(name, token, { httpOnly: true, secure: AUTH_COOKIE_SECURE, sameSite: AUTH_COOKIE_SAMESITE, path: '/api/v1/auth', expires: expiresAt })`; `clearRefreshCookie(res, config)` con las mismas opciones; `assertAllowedOrigin(req, corsOrigins)`: si llega cabecera `Origin` y no está en `CORS_ORIGINS` ⇒ `ForbiddenException('Origen no permitido')` (CSRF de `refresh`/`logout` cuando `SameSite=None`; sin `Origin` se admite para el BFF de NextAuth, D-08).
- **`auth.controller.ts`** (`@ApiTags('auth') @Controller('auth')`): `login`, `login/2fa`, `refresh`, `logout` con `@Public()`; `logout-all` y `me` protegidos (`@ApiBearerAuth()`). Rutas públicas con `@Throttle({ default: { limit: 20, ttl: 60_000 } })` (ráfagas antes de bcrypt). Usa `@Res({ passthrough: true })` para la cookie y `@Ip()` / `@Headers('user-agent')` (recortado a 255) para el contexto. `refresh` sin cookie ⇒ 401 y borra la cookie; error del caso de uso ⇒ borra la cookie y relanza.
- **`two-factor.controller.ts`** (`@ApiTags('auth') @Controller('auth')`): `2fa/setup` y `2fa/verify-setup` con `@Public()` (el token de enrolamiento va en el cuerpo); `2fa/recovery-codes` y `2fa/reset` con `@Roles('ADMIN', 'SUPER_ADMIN')`; `users/:userId/2fa/reset` con `@Roles('SUPER_ADMIN')` y `ParseUUIDPipe`.
- **DTOs** (`dto/`; `class-validator`, mensajes en español, `@ApiProperty` explícito):
  - `login.request.dto.ts`: `email` (`@IsEmail @MaxLength(254)`, `@Transform` trim + minúsculas), `password` (`@IsString @Length(1, 128)`; sin política: no se revela).
  - `complete-mfa-login.request.dto.ts`: `challengeToken` (`@IsJWT`), `totpCode?` (`@Matches(/^\d{6}$/)`), `recoveryCode?` (`@Matches(RECOVERY_CODE_INPUT_PATTERN)`); validación de clase "exactamente uno" (`@ValidateIf` + validador propio) ⇒ 400 "Envía un código de la app o un código de recuperación".
  - `enrollment-token.request.dto.ts`: `enrollmentToken` (`@IsJWT`).
  - `verify-setup.request.dto.ts`: `enrollmentToken`, `totpCode`.
  - `step-up.request.dto.ts`: `password` (`@Length(1,128)`), `totpCode` (6 dígitos). `totp-code.request.dto.ts`: `totpCode`.
  - Respuestas: `auth-user.response.dto.ts` (`id, email, role, companyId, employeeId, twoFactorEnabled`), `session.response.dto.ts` (`mfaRequired: false, accessToken, tokenType: 'Bearer', expiresIn, user`), `login.response.dto.ts` (unión documentada con `oneOf`: sesión / `{ mfaRequired: true, challengeToken, expiresIn: 300 }` / `{ mfaRequired: false, mfaEnrollmentRequired: true, enrollmentToken, expiresIn: 600 }`), `totp-setup.response.dto.ts`, `verify-setup.response.dto.ts` (sesión + `recoveryCodes`), `recovery-codes.response.dto.ts`, `me.response.dto.ts`, `ok.response.dto.ts` (`{ ok: true }`). Nunca `passwordHash`, `securityPin`, secreto TOTP (tras enrolar), hashes ni refresh token en el cuerpo.
- **`auth.module.ts`**: controllers; los 12 casos de uso y 2 servicios; puertos → adaptadores (`useClass`); `JwtAuthTokens` como factory con `ConfigService`; `{ provide: APP_GUARD, useClass: JwtAuthGuard }`, `{ provide: APP_GUARD, useClass: RolesGuard }`. No exporta nada: los demás módulos solo usan los decoradores de `common/presentation` y `Actor`.

#### Scripts (D-4, D-5)
- **`scripts/cli.ts`**: `createPrisma()` (lee `DATABASE_URL`), `arg(name)`, `promptHidden(question)` (`node:readline/promises` sin eco; solo si `process.stdin.isTTY`).
- **`scripts/bootstrap-super-admin.ts`** — `npm run bootstrap:super-admin` (`node dist/scripts/bootstrap-super-admin.js`):
  1. Correo: `--email=` o `BOOTSTRAP_SUPER_ADMIN_EMAIL`; contraseña: `BOOTSTRAP_SUPER_ADMIN_PASSWORD` o prompt oculto. **Sin valores por defecto**; si falta alguno y no hay TTY ⇒ sale con código 1.
  2. Valida correo y `isStrongPassword` (política común).
  3. Transacción: si existe algún `User` con `role = SUPER_ADMIN` o con ese correo (sin mayúsculas) ⇒ aborta con código 1 y mensaje "Ya existe un SUPER_ADMIN o el correo está en uso" (no modifica nada). Si no: crea `User { role: SUPER_ADMIN, status: ACTIVE, companyId: null, securityPin: null, password: bcrypt 12, tokenVersion: 0 }` y `AuditLog { action: 'SUPER_ADMIN_BOOTSTRAP', userId: <id>, resource: 'User:<id>', companyId: null }`.
  4. Imprime solo "SUPER_ADMIN creado: <correo>. Inicia sesión para configurar Google Authenticator." (nunca la contraseña). 2FA en el primer login (flujo de enrolamiento).
  5. Si `NODE_ENV=production` exige `--confirm`. Nunca contra la BD compartida sin aprobación (B-15).
- **`scripts/reset-super-admin-2fa.ts`** — `npm run reset-2fa:super-admin -- --email=<correo> --confirm`: busca un `SUPER_ADMIN` con ese correo (si no, código 1); en una transacción borra secreto y códigos, `totpEnabledAt = null`, `totpLastUsedStep = null`, `tokenVersion++`, revoca refresh tokens y escribe `AuditLog { action: 'AUTH_2FA_RESET', newValues: { via: 'cli' } }`. Es la única vía para el SUPER_ADMIN que perdió el autenticador y los códigos (D-5 b).
- Los scripts usan Prisma y `BcryptPasswordHasher` directamente (igual que `backfill-default-company.ts`): son puntos de entrada de infraestructura, no rutas HTTP.

#### Impacto en HU-01 (D-1 y criterio 12)
| Archivo | Cambio |
|---|---|
| `companies/presentation/dto/register-company.request.dto.ts` | Quitar `AdminDataDto.pin`; importar constantes de `common/domain/password-policy.ts`. Enviar `pin` ⇒ 400 "Datos inválidos: property pin should not exist" traducido por la fábrica existente (B-14). |
| `companies/application/register-company.use-case.ts` | `admin: { email, password }`; un solo `hash`. |
| `companies/domain/company-registration.repository.ts` | `admin: { email, passwordHash }` (sin `pinHash`). |
| `companies/infrastructure/prisma-company-registration.repository.ts` | `securityPin` no se escribe (queda `NULL`). Sigue creando ADMIN `ACTIVE`; sin 2FA ⇒ su primer login va a enrolamiento (D-3). |
| `companies/presentation/companies.controller.ts` | `@Public()` en `POST /companies/register`. |
| `companies/companies.module.ts` | Quitar el provider de `PasswordHasher` (lo da `PasswordHasherModule`). |
| `health/presentation/health.controller.ts` | `@Public()`. |
| Tests de HU-01 (`*.spec.ts`, `companies-register.int-spec.ts`, `helpers/register-payload.ts`, `rate-limit.int-spec.ts`) | Sin PIN: el hasher se llama 1 vez; casos de PIN inválido se sustituyen por "campo `pin` → 400"; `securityPin` en BD es `NULL`. |
| Swagger / ejemplos de §2 de HU-01 | El ejemplo de HU-01 con `pin` queda obsoleto; la referencia vigente es este diseño. |

### Modelo de datos y migración

#### Cambios en `schema.prisma`
```prisma
enum UserRole {
  ADMIN
  EMPLOYEE
  SUPER_ADMIN   // al final: coincide con ALTER TYPE ... ADD VALUE (sin BEFORE)
}

model User {
  // ...campos existentes sin cambios (securityPin se conserva, nulo en nuevos: D-1)
  tokenVersion        Int       @default(0)   // sube al revocar sesiones / reinscribir 2FA (criterio 11)
  totpSecretEncrypted String?                  // AES-256-GCM "v<n>.<iv>.<tag>.<ct>"; pendiente o activo
  totpEnabledAt       DateTime?                // null = 2FA inactivo
  totpLastUsedStep    Int?                     // último paso TOTP aceptado (anti-replay); ~5,9e7 cabe en Int
  refreshTokens       RefreshToken[]
  recoveryCodes       RecoveryCode[]
}

model RefreshToken {
  id         String    @id @default(uuid())
  userId     String
  user       User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  familyId   String    // una "sesión" = una familia de rotación
  tokenHash  String    @unique   // SHA-256 hex del token opaco
  expiresAt  DateTime  // absoluta por familia: la rotación no la extiende (B-6)
  rotatedAt  DateTime?
  revokedAt  DateTime?
  ipAddress  String?
  userAgent  String?
  createdAt  DateTime  @default(now())
  @@index([userId])
  @@index([familyId])
}

model RecoveryCode {
  id        String    @id @default(uuid())
  userId    String
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  codeHash  String    // SHA-256 hex del código normalizado
  usedAt    DateTime?
  createdAt DateTime  @default(now())
  @@unique([userId, codeHash])
}

model AuthRateLimit {
  key             String    @id   // "ip:<ip>" | "acct:<sha256(correo)>"
  failures        Int       @default(0)
  windowStartedAt DateTime
  lockedUntil     DateTime?
  updatedAt       DateTime  @updatedAt
  @@index([updatedAt])
}
```
- Sin `companyId` en `RefreshToken`/`RecoveryCode`: son datos de identidad del usuario y heredan su empresa por `userId` (un SUPER_ADMIN no tiene empresa). `AuthRateLimit` es global por diseño (IP/correo). Excepción explícita a AGENTS §6.3 (B-13).
- `onDelete: Cascade` en tablas de auth: borrar un usuario borra sus credenciales derivadas (la app Next no borra usuarios con FK a estas tablas porque no las conoce; si lo hiciera, la cascada evita un error de FK en la app vieja).

#### Migración `20261218150000_add_auth_two_factor` (aditiva, D-07, ADR-002)
Generada con `prisma migrate diff --from-migrations prisma/migrations --to-schema prisma/schema.prisma --script` (o `migrate dev --create-only` contra `nomiflex_dev`) y revisada a mano. Solo puede contener:
- `ALTER TYPE "UserRole" ADD VALUE 'SUPER_ADMIN';` (no reversible; no se usa el valor en la misma migración).
- `ALTER TABLE "User" ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "totpSecretEncrypted" TEXT, ADD COLUMN "totpEnabledAt" TIMESTAMP(3), ADD COLUMN "totpLastUsedStep" INTEGER;` (default constante ⇒ sin reescritura en PostgreSQL ≥ 11).
- `CREATE TABLE "RefreshToken"`, `"RecoveryCode"`, `"AuthRateLimit"` con sus índices, únicos y FK (`ON DELETE CASCADE`).
- Prohibido: `DROP`, `SET NOT NULL` sobre columnas existentes, cambios en `securityPin`, `UPDATE` de datos.
Compatibilidad con la app Next: sus `INSERT` en `User` obtienen `tokenVersion = 0` y nulos; sus lecturas no ven las columnas nuevas. Riesgo H4: una fila `SUPER_ADMIN` rompe cualquier lectura de esa fila desde el cliente Prisma de la app Next ⇒ no ejecutar el bootstrap en la BD compartida hasta que el equipo de frontend regenere su cliente con el enum (copia byte a byte de esta migración a la raíz, ADR-002 §3) o retire esas lecturas (B-15).
Sin backfill: los usuarios existentes quedan con 2FA inactivo; los ADMIN entran por enrolamiento.

### Variables de entorno nuevas (`config/env.validation.ts`, `.env.example`, `memory.md`)
| Variable | Regla de validación | Por defecto | `.env.example` (ficticio) |
|---|---|---|---|
| `JWT_ACCESS_SECRET` | obligatoria; ≥ 32 caracteres | — | `cambia-esto-por-48-bytes-aleatorios-en-base64-acceso` |
| `JWT_MFA_SECRET` | obligatoria; ≥ 32 caracteres; **distinta** de `JWT_ACCESS_SECRET` | — | `cambia-esto-por-48-bytes-aleatorios-en-base64-mfa` |
| `TOTP_ENCRYPTION_KEY` | obligatoria; base64 que decodifica a **exactamente 32 bytes** | — | 32 bytes ficticios en base64 (p. ej. 44 caracteres `AAAA…=` con comentario "genera con `node -e \"console.log(require('crypto').randomBytes(32).toString('base64'))\"`") |
| `TOTP_ENCRYPTION_KEY_VERSION` | entero 1–999 | `1` | `1` |
| `AUTH_COOKIE_SECURE` | booleano; en `production` debe ser `true` | `true` | `false` (solo local http) |
| `AUTH_COOKIE_SAMESITE` | `lax` \| `strict` \| `none`; `none` exige `AUTH_COOKIE_SECURE=true` | `lax` | `lax` |
| `TRUST_PROXY` | entero 0–5 (saltos de proxy de confianza) | `0` | `0` |
Solo scripts (fuera del esquema de la app; en `.env.example` comentadas y sin valor): `BOOTSTRAP_SUPER_ADMIN_EMAIL`, `BOOTSTRAP_SUPER_ADMIN_PASSWORD` (se recomienda pasarlas en la línea de comandos o usar el prompt, nunca dejarlas en `.env`).
`test/setup-env.ts` fija valores de prueba ficticios para las tres obligatorias.

### Contrato HTTP (publicable para el frontend HU-2.1, D-10)
Base: `{API_URL}/api/v1`. Envelope `{ success, data, error }` (AGENTS §5). Cookie de refresh `nomiflex_rt` (`HttpOnly`, `Secure` según entorno, `SameSite` según entorno, `Path=/api/v1/auth`); el frontend **debe** usar `credentials: 'include'` en `login`, `login/2fa`, `2fa/verify-setup`, `refresh`, `logout`. El access token se guarda **en memoria** (D-11) y se envía como `Authorization: Bearer <accessToken>`.

| Método | Ruta | Roles | Request | Respuesta y códigos |
|---|---|---|---|---|
| POST | `/auth/login` | Público | `{ email, password }` | 200 (3 formas, ver ejemplos) · 400 · 401 · 429 |
| POST | `/auth/login/2fa` | Público (challengeToken) | `{ challengeToken, totpCode }` o `{ challengeToken, recoveryCode }` | 200 sesión + Set-Cookie · 400 · 401 · 429 |
| POST | `/auth/2fa/setup` | Público (enrollmentToken) | `{ enrollmentToken }` | 200 `{ otpauthUri, manualEntryKey, issuer, accountName, algorithm, digits, period }` · 401 · 409 · 429 |
| POST | `/auth/2fa/verify-setup` | Público (enrollmentToken) | `{ enrollmentToken, totpCode }` | 200 sesión + `recoveryCodes` + Set-Cookie · 400 · 401 · 409 · 429 |
| POST | `/auth/refresh` | Público (cookie) | — | 200 sesión + Set-Cookie nueva · 401 (+ borra cookie) · 403 origen |
| POST | `/auth/logout` | Público (cookie) | — | 200 `{ ok: true }` (+ borra cookie) · 403 origen |
| POST | `/auth/logout-all` | Autenticado | — | 200 `{ ok: true }` (+ borra cookie) · 401 |
| GET | `/auth/me` | Autenticado | — | 200 `MeResponse` · 401 |
| POST | `/auth/2fa/recovery-codes` | ADMIN, SUPER_ADMIN | `{ password, totpCode }` | 200 `{ recoveryCodes }` · 400 · 401 · 403 · 429 |
| POST | `/auth/2fa/reset` | ADMIN, SUPER_ADMIN | `{ password, totpCode }` | 200 `{ ok: true }` (+ borra cookie; todas las sesiones revocadas) · 400 · 401 · 403 · 429 |
| POST | `/auth/users/:userId/2fa/reset` | SUPER_ADMIN | `{ totpCode }` (del SUPER_ADMIN) | 200 `{ ok: true }` · 400 · 401 · 403 · 404 · 429 |
| POST | `/companies/register` | Público (cambia: sin `pin`) | ver HU-01 sin `admin.pin` | igual que HU-01 |
| GET | `/health` | Público | — | igual que HU-01 |

Ejemplos:
```jsonc
// POST /auth/login  { "email": "dueno@ejemplo.co", "password": "Clave-Segura1" }

// 200 — EMPLOYEE (sesión directa; Set-Cookie: nomiflex_rt=...; HttpOnly; Path=/api/v1/auth; SameSite=Lax; Secure)
{ "success": true, "error": null, "data": {
  "mfaRequired": false, "accessToken": "eyJhbGciOiJIUzI1NiIs...", "tokenType": "Bearer", "expiresIn": 900,
  "user": { "id": "0b6f…", "email": "ana@ejemplo.co", "role": "EMPLOYEE", "companyId": "6f1c…", "employeeId": "a1b2…", "twoFactorEnabled": false } } }

// 200 — ADMIN/SUPER_ADMIN con 2FA activo
{ "success": true, "error": null, "data": { "mfaRequired": true, "challengeToken": "eyJ…", "expiresIn": 300 } }

// 200 — ADMIN/SUPER_ADMIN sin 2FA (primer ingreso o tras reset)
{ "success": true, "error": null, "data": { "mfaRequired": false, "mfaEnrollmentRequired": true, "enrollmentToken": "eyJ…", "expiresIn": 600 } }

// POST /auth/2fa/setup  { "enrollmentToken": "eyJ…" }
{ "success": true, "error": null, "data": {
  "otpauthUri": "otpauth://totp/Nomiflex:dueno%40ejemplo.co?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=Nomiflex&algorithm=SHA1&digits=6&period=30",
  "manualEntryKey": "JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP", "issuer": "Nomiflex", "accountName": "dueno@ejemplo.co",
  "algorithm": "SHA1", "digits": 6, "period": 30 } }
// El frontend dibuja el QR a partir de otpauthUri (el backend no genera imágenes).

// POST /auth/2fa/verify-setup  { "enrollmentToken": "eyJ…", "totpCode": "492039" }
{ "success": true, "error": null, "data": {
  "mfaRequired": false, "accessToken": "eyJ…", "tokenType": "Bearer", "expiresIn": 900,
  "user": { "id": "0b6f…", "email": "dueno@ejemplo.co", "role": "ADMIN", "companyId": "6f1c…", "employeeId": null, "twoFactorEnabled": true },
  "recoveryCodes": ["K7QF-3MZD-9TRA-PL2X", "…10 en total…"] } }
// Los códigos se muestran UNA vez; el frontend debe pedir al usuario que los guarde.

// POST /auth/login/2fa  { "challengeToken": "eyJ…", "totpCode": "817264" }   (o "recoveryCode": "K7QF-3MZD-9TRA-PL2X")
// 200 → misma forma de sesión que EMPLOYEE (con twoFactorEnabled: true)

// POST /auth/refresh  (sin cuerpo; cookie nomiflex_rt)  → 200 misma forma de sesión + cookie rotada
// GET /auth/me
{ "success": true, "error": null, "data": { "id": "0b6f…", "email": "dueno@ejemplo.co", "role": "ADMIN", "companyId": "6f1c…",
  "employeeId": null, "twoFactorEnabled": true, "recoveryCodesRemaining": 9 } }

// Errores (mismo envelope)
{ "success": false, "data": null, "error": "Credenciales inválidas" }                                   // 401
{ "success": false, "data": null, "error": "Código inválido o verificación expirada. Inicia sesión de nuevo." } // 401
{ "success": false, "data": null, "error": "Sesión inválida o expirada" }                               // 401
{ "success": false, "data": null, "error": "Demasiados intentos fallidos. Intenta de nuevo en 15 minutos." }    // 429 + Retry-After: 900
```
Reglas para el cliente:
1. 401 en una ruta protegida ⇒ un solo `POST /auth/refresh` en vuelo (single-flight); si falla, ir a login. Dos refresh simultáneos con la misma cookie se tratan como reuso y cierran todas las sesiones (B-7).
2. Al recargar la página, el access no existe (memoria): llamar a `POST /auth/refresh` para obtener access y `user`.
3. `challengeToken`/`enrollmentToken` caducan (5/10 min): ante 401 en `login/2fa`, `2fa/setup` o `2fa/verify-setup` volver a `login`.
4. El PIN desaparece del login y del registro (D-1). El modal del frontend pide el código de 6 dígitos de Google Authenticator o un código de recuperación.
5. NextAuth como BFF (D-08): el provider llama a `login`/`login/2fa`, lee `Set-Cookie: nomiflex_rt` de la respuesta y la reenvía en `refresh`; sin cabecera `Origin` el backend lo admite.
6. Roles en el JWT: `SUPER_ADMIN` (`companyId: null`), `ADMIN`, `EMPLOYEE`.
7. Anti-replay TOTP: un mismo intervalo de 30 s no admite dos operaciones con código TOTP (p. ej. `login/2fa` seguido de `2fa/reset` o `2fa/recovery-codes`): la segunda responde 401. El cliente debe pedir al usuario que espere al siguiente código de Google Authenticator antes de reintentar.

### Seguridad y multitenancy
- **Origen de `companyId`/actor:** solo del access token verificado y confirmado contra la BD (`tv`, estado, empresa activa) en cada petición (B-5). Ningún DTO acepta `companyId`, `role` ni `userId` del actor (`forbidNonWhitelisted`). `SUPER_ADMIN` ⇒ `companyId = null` por invariante de `canLogIn`.
- **Pertenencia:** HU-2.2 no expone datos de empresa salvo `me` (los del propio usuario). El único endpoint que actúa sobre otro usuario (`users/:userId/2fa/reset`) es solo `SUPER_ADMIN` (sin tenant, D-05) y solo sobre `role = ADMIN`; un ADMIN no puede invocarlo (403) ni afectar a otra empresa.
- **Métodos sin tenant acotados (B-13):** `findLoginCandidateByEmail` (correo único global), `findLoginCandidateById`/`findActorState` (id del token), `findByHash` (hash del refresh). Ninguno devuelve listas ni datos de otras filas.
- **Contraseñas/tiempos:** `compare` siempre se ejecuta (hash ficticio si no existe el usuario); mismo 401 para cualquier fallo de credenciales o de estado (criterios 5 y 6). Sin enumeración por 429: el contador de cuenta también existe para correos inexistentes.
- **2FA:** secreto cifrado AES-256-GCM con AAD = userId; nunca se devuelve tras `verify-setup`; ventana ±1 paso; anti-replay con `afterTimeStep` + `updateMany` condicional (dos peticiones concurrentes con el mismo código: solo una gana). El contador de cuenta solo se limpia tras un login **completo**, así que conocer la contraseña no reinicia los intentos de TOTP (B-4). Riesgo aceptado de D-3: quien conozca la contraseña de un ADMIN aún no enrolado podría enrolar su propio autenticador; mitigación: el ADMIN de HU-01 y el SUPER_ADMIN del bootstrap deben iniciar sesión y enrolarse de inmediato (documentarlo al frontend).
- **Sesiones:** refresh opaco de 256 bits, SHA-256 en BD, rotación con detección de reuso (revoca todo + `tv++` + auditoría), expiración absoluta por familia (7 d; 1 d SUPER_ADMIN), cookie `httpOnly` con `Path=/api/v1/auth`. `tokenVersion` sube en: habilitar 2FA, reset de 2FA (propio, por SUPER_ADMIN o CLI), `logout-all`, reuso de refresh. Desactivar/cambiar rol/reset de contraseña llegan con HU-04 y deben usar `revokeAllSessions`.
- **CSRF:** cookie solo en `/api/v1/auth`; `refresh` y `logout` validan `Origin` contra `CORS_ORIGINS`; CORS con origen exacto y `credentials: true` (ya en HU-01).
- **Rate limit (D-6, B-2/B-3):** `AuthRateLimit` en PostgreSQL, por cuenta: 5 fallos en 15 min ⇒ bloqueo de 15 min; por IP: 20 fallos en 15 min (B-3 aprobado con 20) ⇒ bloqueo de 15 min, 429 + `Retry-After`. Primera línea: `@Throttle` 20 req/min por IP en las rutas públicas de auth y 100/min global (memoria, por instancia). `TRUST_PROXY` debe ajustarse al desplegar detrás de un proxy; si no, todos los clientes comparten la IP del proxy (memory pendiente 8).
- **Transacciones:** `enableTotp`, `resetTwoFactor`, `revokeAllSessions`, `rotate`, bootstrap y reset CLI.
- **Auditoría (criterio 28):** acciones de `auth-audit-log.ts` en `AuditLog` con `companyId` del usuario afectado (null para SUPER_ADMIN), `ipAddress` y sin secretos.
- **Logs (criterio 27):** el filtro no registra cuerpos; ningún caso de uso registra correos, contraseñas, códigos ni tokens; Prisma sin log de queries.

### Errores de dominio → HTTP
| Origen | Código / condición | HTTP | Mensaje (`error`) |
|---|---|---|---|
| ValidationPipe | DTO inválido, campo no permitido (incluido `pin` en registro) | 400 | "Datos inválidos: …" |
| Dominio | `INVALID_CREDENTIALS` | 401 | "Credenciales inválidas" |
| Dominio | `INVALID_MFA_STEP` | 401 | "Código inválido o verificación expirada. Inicia sesión de nuevo." |
| Dominio / guard | `INVALID_SESSION`, token inválido, `tv` viejo, usuario o empresa inactivos | 401 | "Sesión inválida o expirada" |
| Guard | sin `Authorization` | 401 | "No autenticado" |
| RolesGuard | rol insuficiente | 403 | "No tienes permisos para realizar esta acción" |
| `refresh-cookie.ts` | `Origin` no permitido | 403 | "Origen no permitido" |
| Dominio | `ADMIN_USER_NOT_FOUND` | 404 | "Usuario no encontrado" |
| Dominio | `INVALID_STEP_UP` | 400 | "Contraseña o código de verificación inválidos" |
| Dominio | `TWO_FACTOR_SETUP_MISSING` | 400 | "Primero genera el código QR" |
| Dominio | `TWO_FACTOR_ALREADY_ENABLED` | 409 | "La verificación en dos pasos ya está activa" |
| Dominio | `TOO_MANY_ATTEMPTS` | 429 + `Retry-After` | "Demasiados intentos fallidos. Intenta de nuevo en N minutos." |
| Throttler | ráfaga | 429 | "Demasiadas solicitudes. Intenta de nuevo más tarde." |
| Otro | inesperado (p. ej. etiqueta GCM inválida) | 500 | "Error interno del servidor" |
Los fallos de step-up en rutas autenticadas son 400 (no 401) para que el cliente no los confunda con un access caducado e intente refrescar (B-21).

### Plan de pruebas (unitarias, integración, dos empresas)
Unitarias (`npm run test`, sin BD; casos de uso con puertos simulados y reloj falso de Vitest):
| Archivo | Casos | Criterios |
|---|---|---|
| `auth/domain/login-policy.spec.ts` | tabla: ACTIVE/PENDING/INACTIVE × rol × empresa activa/inactiva/nula × empleado activo/inactivo; SUPER_ADMIN con empresa ⇒ false; `requiresTwoFactor` | 4, 8 (D-8), 23 |
| `auth/domain/recovery-code.spec.ts` | normaliza minúsculas, espacios y guiones; patrón rechaza longitudes erróneas | 19 |
| `common/domain/password-policy.spec.ts` | 10–64, mayúscula, minúscula, número | regla de contraseña |
| `common/infrastructure/bcrypt-password-hasher.spec.ts` | `compare` verdadero/falso; `compare(x, null)` ⇒ false y tarda ≈ lo mismo que con hash real (mismo coste) | 6 |
| `auth/infrastructure/aes-gcm-totp-secret-cipher.spec.ts` | ida y vuelta; IV distinto en cada cifrado; etiqueta alterada ⇒ error; AAD de otro usuario ⇒ error; prefijo `v1.`; versión distinta ⇒ error | 16 |
| `auth/infrastructure/otplib-totp.spec.ts` | código del paso actual, −1 y +1 válidos; −2/+2 inválidos; `afterStep = paso actual` ⇒ null (replay); código no numérico ⇒ null; URI con issuer Nomiflex, SHA1, 6, 30; secreto de 32 caracteres Base32 | 14, 17, 18 |
| `auth/infrastructure/jwt-auth-tokens.spec.ts` | access válido; expirado; firmado con el secreto MFA ⇒ null en `verifyAccess`; `alg: none` ⇒ null; MFA con `purpose` cruzado ⇒ null | 7, 12 |
| `auth/infrastructure/node-opaque-tokens.spec.ts` | longitud del refresh (43); 10 códigos únicos con formato; `sha256` determinista | 9, 19 |
| `auth/application/login.use-case.spec.ts` | EMPLOYEE ⇒ sesión y `clearAccount`; admin con 2FA ⇒ challenge, **sin** `clearAccount`; admin sin 2FA ⇒ enrollment; usuario inexistente ⇒ `compare(…, null)` llamado + 401 + `recordFailure`; clave errónea / PENDING / INACTIVE / empresa inactiva / `companyId` nulo ⇒ mismo 401; bloqueado ⇒ 429 sin llamar a `compare`; auditoría en éxito y fallo | 1–6, 13, 21, 22, 28 |
| `auth/application/complete-mfa-login.use-case.spec.ts` | TOTP válido ⇒ sesión; replay ⇒ 401; challenge con `tv` viejo / expirado / de enrolamiento ⇒ 401; código de recuperación válido una vez y el 2.º uso ⇒ 401; fallo ⇒ `recordFailure` con cuenta | 2, 17–19 |
| `auth/application/start-totp-enrollment.use-case.spec.ts` / `confirm-totp-enrollment.use-case.spec.ts` | secreto cifrado guardado; 2FA ya activo ⇒ 409; confirmar con código erróneo ⇒ 401 y no activa; correcto ⇒ activa, 10 códigos, `tv++`, sesión emitida; sin setup previo ⇒ 400 | 14–16, 21 |
| `auth/application/refresh-session.use-case.spec.ts` | rotación conserva `familyId` y `expiresAt`; token rotado reusado ⇒ `revokeAllSessions` + auditoría + 401; expirado ⇒ 401; usuario desactivado ⇒ revoca familia + 401; `rotate` false ⇒ reuso | 8, 9 |
| `auth/application/*-two-factor*.spec.ts`, `regenerate-recovery-codes.use-case.spec.ts` | step-up correcto/incorrecto (400 + `recordFailure`); reset propio ⇒ `resetTwoFactor`; reset por SUPER_ADMIN sobre ADMIN ⇒ ok, sobre EMPLOYEE/SUPER_ADMIN/inexistente ⇒ 404; auditoría con actor | 20, D-5 |
| `auth/application/authenticate-access-token.use-case.spec.ts` | token válido ⇒ Actor; `tv` distinto ⇒ 401; usuario INACTIVE ⇒ 401; empresa inactiva ⇒ 401 | 11, 12, D-8 |
| `auth/presentation/guards/*.spec.ts` | `@Public()` deja pasar sin cabecera; sin cabecera ⇒ 401; `@Roles('SUPER_ADMIN')` con ADMIN ⇒ 403 | 12 |
| `auth/presentation/refresh-cookie.spec.ts` | opciones de cookie (httpOnly, path, sameSite, secure, expires); `Origin` permitido/ausente/ajeno | 9, D-11 |
| `config/env.validation.spec.ts` | falta cada secreto ⇒ error; secretos iguales ⇒ error; clave TOTP de 31/33 bytes ⇒ error; producción con `AUTH_COOKIE_SECURE=false` ⇒ error; `SameSite=none` sin Secure ⇒ error | 16, entorno |
| `common/presentation/all-exceptions.filter.spec.ts` | kinds nuevos ⇒ 401/403/404/429; `Retry-After` presente | 13, 29 |
| Specs de HU-01 actualizadas | sin PIN; hasher 1 vez | D-1 |

Integración (`npm run test:int`, Supertest + `nomiflex_test`; `global-setup` aplica las 4 migraciones en BD vacía; los TOTP se generan en la prueba con `otplib` a partir de `manualEntryKey`):
| Archivo | Casos | Criterios |
|---|---|---|
| `auth-login.int-spec.ts` | registrar empresa (HU-01, sin PIN) ⇒ login ADMIN ⇒ `mfaEnrollmentRequired`; setup ⇒ verify-setup ⇒ 200 con access, cookie (`HttpOnly`, `Path=/api/v1/auth`) y 10 códigos; en BD `totpSecretEncrypted` empieza por `v1.` y no contiene el secreto Base32; login de nuevo ⇒ `mfaRequired` ⇒ `login/2fa` ⇒ 200; mismo código otra vez ⇒ 401 (replay); EMPLOYEE (fila creada en la prueba con `employeeId`) ⇒ sesión directa sin 2FA; PENDING, INACTIVE, empleado inactivo, empresa `isActive=false`, correo inexistente, clave errónea ⇒ **mismo** 401 y mismo cuerpo; correo con mayúsculas ⇒ entra; cuerpo con `pin` o `totpCode` en `login` ⇒ 400; recorrido recursivo de todas las respuestas sin claves `password`, `securityPin`, `totpSecret*`, `hash`, `refreshToken` | 1–7, 14–16, 22, 27, 29 |
| `auth-two-factor.int-spec.ts` | código de recuperación entra una vez y `me.recoveryCodesRemaining` = 9; regenerar con contraseña+TOTP ⇒ 10 nuevos, los viejos fallan; regenerar con TOTP erróneo ⇒ 400; reset propio ⇒ access viejo ⇒ 401, refresh viejo ⇒ 401, siguiente login ⇒ enrolamiento; SUPER_ADMIN resetea a un ADMIN ⇒ `AuditLog AUTH_2FA_RESET`; ADMIN llamando a ese endpoint ⇒ 403; challenge expirado (reloj falso o token firmado con `exp` pasado) ⇒ 401; enrollmentToken en `login/2fa` ⇒ 401 | 15, 19, 20, 21, D-5 |
| `auth-session.int-spec.ts` | refresh rota (cookie distinta) y el access nuevo funciona; reusar el refresh anterior ⇒ 401 y **todas** las sesiones del usuario caen (incluida una 2.ª sesión) + `AuditLog AUTH_REFRESH_REUSE`; logout ⇒ ese refresh ⇒ 401, otra sesión sigue viva; logout-all ⇒ todos los access y refresh ⇒ 401; `Origin` ajeno en refresh ⇒ 403; SUPER_ADMIN ⇒ `refreshExpiresAt` ≈ 1 día; ADMIN ≈ 7 días | 8–11, D-7 |
| `auth-guards.int-spec.ts` | `/health` y `/companies/register` sin token ⇒ 200/201; `/auth/me` sin token ⇒ 401, con token alterado ⇒ 401, con challengeToken como Bearer ⇒ 401; `tv` incrementado en BD ⇒ 401; `UPDATE "User" SET status='INACTIVE'` (simula la app Next) ⇒ siguiente petición 401 | 11, 12 |
| `auth-tenancy.int-spec.ts` (**dos empresas**) | registrar A y B; enrolar y loguear ambos ADMIN; `me` de A ⇒ `companyId` de A y nunca ids de B (y viceversa); el JWT de A decodificado lleva solo `companyId` de A; ADMIN A ⇒ `POST /auth/users/<adminB>/2fa/reset` ⇒ 403 y B sigue con 2FA; `logout-all` de A no invalida la sesión de B; (en `auth-rate-limit.int-spec.ts`) bloquear la cuenta de A no bloquea la de B; la cookie de A en `refresh` devuelve solo el usuario de A; desactivar la empresa A ⇒ ADMIN A 401 y ADMIN B sigue entrando; SUPER_ADMIN ⇒ `companyId: null` | 30, D-8 |
| `auth-rate-limit.int-spec.ts` (`RATE_LIMIT_ENABLED=true` y `TRUST_PROXY=1` con `vi.hoisted`; cada escenario usa su propio `X-Forwarded-For` para separar el contador de IP del de cuenta) | 5 claves erróneas ⇒ 6.º intento 429 con `Retry-After` ≈ 900 aunque la clave sea correcta; correo inexistente ⇒ también 429 al 6.º (sin enumeración); fallos de TOTP en `login/2fa` cuentan para la misma cuenta; login completo limpia el contador de cuenta; 5 fallos con correos distintos desde la misma IP ⇒ IP bloqueada; cuenta A bloqueada (desde IP 1) y cuenta B entra (desde IP 2); `AuditLog AUTH_LOCKED` | 13, 18, D-6 |
| `legacy-compat.int-spec.ts` (MOD) | `INSERT` en `User` al estilo Next sin columnas nuevas ⇒ `tokenVersion = 0`; borrar un `User` con refresh tokens ⇒ cascada | D-07 |
| `companies-register.int-spec.ts` (MOD) | sin PIN ⇒ 201 y `securityPin` NULL; con `admin.pin` ⇒ 400 | D-1 |
Scripts (prueba manual registrada en §3, contra `nomiflex_dev`): bootstrap sin variables y sin TTY ⇒ código 1; con datos ⇒ crea SUPER_ADMIN y `AuditLog`; segunda ejecución ⇒ código 1 sin cambios; login del SUPER_ADMIN ⇒ enrolamiento; `reset-2fa:super-admin` ⇒ siguiente login vuelve a enrolamiento.

### Orden de implementación (pasos pequeños verificables)
0. **Contrato (D-10):** Santiago comparte la sección "Contrato HTTP" con HU-2.1 (Jamh Muñoz) antes del paso 1; si piden cambios, vuelven al arquitecto.
1. **Dependencias y entorno:** `npm install --save-exact @nestjs/jwt@12.0.5 otplib@13.6.0 cookie-parser@1.4.7` y `-D @types/cookie-parser@1.4.10`; `env.validation.ts` + spec; `.env.example`; `setup-env.ts`; ESLint de capas. ✔ `test`, `lint`, `build`.
2. **Común:** `role.ts`, `actor.ts`, `domain-error.ts`, filtro + spec, `password-policy.ts` + spec, `PasswordHasher.compare` + spec, `PasswordHasherModule`, decoradores. ✔ unitarios.
3. **HU-01 sin PIN (D-1):** DTO, caso de uso, puerto, repositorio, módulo, tests. ✔ `test` y `test:int` de HU-01 en verde.
4. **Schema y migración:** cambios de `schema.prisma`; generar SQL; revisar contra la lista permitida; aplicar en `nomiflex_dev`; `TRUNCATE` del helper. ✔ `db:check` limpio; `legacy-compat.int-spec.ts`.
5. **Dominio auth:** `auth-user.ts`, `login-policy.ts`, `auth-limits.ts`, `recovery-code.ts`, errores, puertos. ✔ specs de dominio; `lint`.
6. **Adaptadores técnicos:** cifrado AES-GCM, `otplib-totp`, `jwt-auth-tokens`, `node-opaque-tokens`. ✔ sus specs (verificar la API real de otplib 13.6.0 y anotar cualquier diferencia).
7. **Repositorios Prisma:** usuario, refresh, intentos (SQL atómico), auditoría. ✔ compila; spec del repositorio de usuario (búsqueda insensible, `take: 2`).
8. **Casos de uso + servicios:** login → MFA → enrolamiento → refresh/logout → me → step-up/reset. ✔ specs unitarias.
9. **Presentación:** guards, `refresh-cookie.ts`, DTOs, controllers, `AuthModule`, `@Public()` en health/register, `app.setup.ts` (cookie-parser, trust proxy, bearer). ✔ `auth-guards`, `auth-login`, `auth-session`, `auth-two-factor`.
10. **Rate limit y aislamiento:** `auth-rate-limit.int-spec.ts`, `auth-tenancy.int-spec.ts`. ✔ verde.
11. **Scripts:** `cli.ts`, bootstrap, reset CLI, scripts de `package.json`; prueba manual en `nomiflex_dev`. ✔ registrado en §3.
12. **Cierre:** `test`, `test:int`, `lint`, `build`; Swagger revisado; §3 del expediente; `memory.md` (dependencias con motivo, variables nuevas, desviaciones); progreso de Santiago.

### Decisiones que requieren aprobación del responsable
| # | Decisión | Recomendación | Alternativa |
|---|---|---|---|
| B-1 | Librerías (ADR-003): `@nestjs/jwt` 12.0.5, `otplib` 13.6.0, `cookie-parser` 1.4.7, `@types/cookie-parser` 1.4.10, versiones exactas; AES-256-GCM con `node:crypto` | Sí | `jose` / `otpauth` / RFC 6238 propio |
| B-2 | **Almacén de D-6 en PostgreSQL** (tabla `AuthRateLimit`), no Redis (no hay Redis ni Docker; el adaptador Redis no declara Nest 12). Throttler en memoria se mantiene como primera línea (20/min por IP en auth públicas, 100/min global). `RATE_LIMIT_ENABLED=false` (solo fuera de producción) apaga también el contador de BD | Sí | Redis cuando haya despliegue con varias instancias |
| B-3 | Por IP se cuentan **solo fallos** (5 en 15 min, D-6). Riesgo: varias personas de una sede tras la misma IP pública comparten el contador | Sí, con 5 | Subir el umbral por IP a 20 y dejar 5 por cuenta |
| B-4 | Contador de cuenta por hash del correo (incluye correos inexistentes, sin enumeración por 429); se limpia solo tras un login **completo** (con 2FA) | Sí | Contador en columnas de `User` (permite enumerar) |
| B-5 | El guard consulta la BD en **cada** petición protegida (`tv`, estado, empresa y empleado activos): una consulta por PK. Recoge al instante los cambios hechos desde la app Next | Sí | Solo en operaciones sensibles (ventana de hasta 15 min con un usuario desactivado) |
| B-6 | Tiempos (D-7, D-2, D-3) como **constantes de dominio**, no variables de entorno; expiración **absoluta** por familia: la rotación no extiende los 7 días (1 día SUPER_ADMIN) | Sí | Expiración deslizante / variables de entorno |
| B-7 | Refresh concurrente con la misma cookie = reuso (revoca todo + `tv++`); el frontend hace single-flight | Sí | Periodo de gracia de unos segundos (más estado y complejidad) |
| B-8 | `verify-setup` **completa el login** (emite sesión) además de entregar los códigos | Sí | Obligar a un nuevo `login` + `login/2fa` tras enrolarse |
| B-9 | `challengeToken` y `enrollmentToken` son JWT firmados con un secreto aparte (`JWT_MFA_SECRET`), enviados en el **cuerpo**; no se guardan en BD (no son de un solo uso; la reutilización queda acotada por el bloqueo de cuenta y su caducidad) | Sí | Tabla de desafíos de un solo uso |
| B-10 | Códigos de recuperación: 10, formato `XXXX-XXXX-XXXX-XXXX` (80 bits), SHA-256; **regenerar no revoca sesiones** (el criterio 20 [P] lo pedía) | Sí | Regenerar revoca las demás sesiones |
| B-11 | **Autoreset** de 2FA (`POST /auth/2fa/reset`, contraseña + TOTP) para ADMIN y SUPER_ADMIN: revoca todo y el próximo login enrola de nuevo. El SUPER_ADMIN **sin** autenticador ni códigos solo se recupera por CLI (D-5 b) | Sí | Autoreset solo para ADMIN |
| B-12 | Reset de un ADMIN por SUPER_ADMIN exige el TOTP del SUPER_ADMIN (step-up); ruta `POST /auth/users/:userId/2fa/reset` dentro del módulo `auth`; objetivo que no es ADMIN ⇒ 404. Sin módulo `users` en HU-2.2 | Sí | Sin step-up / ruta en un módulo `users` nuevo |
| B-13 | Tablas `RefreshToken`, `RecoveryCode`, `AuthRateLimit` **sin `companyId`** y métodos de repositorio de auth "sin tenant" acotados (correo, id del token, hash). Se añade como excepción en AGENTS §6.3 al aprobar | Sí | `companyId` redundante en las tablas de auth |
| B-14 | Registro de HU-01 con `admin.pin` ⇒ **400** (campo no permitido) | Sí | Aceptarlo e ignorarlo (contradice D-1 a) |
| B-15 | No ejecutar el bootstrap ni crear filas `SUPER_ADMIN` en la **BD compartida** hasta que el frontend regenere su cliente Prisma con el enum (copia de la migración a la raíz, ADR-002 §3): su cliente actual fallaría al leer esa fila. **Requiere coordinación con el equipo de frontend** | Sí | Ejecutarlo ya y aceptar errores en la app Next |
| B-16 | Variable `TRUST_PROXY` (0 por defecto) para que la IP del rate limit sea la del cliente detrás de un proxy; el valor real se fija con el despliegue (pendiente 8) | Sí | Esperar a la decisión de despliegue |
| B-17 | Cookie `nomiflex_rt`, `SameSite=lax` por defecto (configurable a `none` con `Secure` si front y API quedan en sitios distintos), `Secure` por defecto, comprobación de `Origin` en `refresh`/`logout`; BFF de NextAuth admitido sin `Origin` | Sí | Refresh en el cuerpo para el BFF (más superficie) |
| B-18 | Usuarios ADMIN/EMPLOYEE heredados con `companyId = NULL` (sin backfill) **no pueden entrar** al backend nuevo (401 genérico) hasta ejecutar el backfill de Action Fitness | Sí | Permitir login sin tenant (rompe D-05) |
| B-19 | Bootstrap: falla si existe **cualquier** SUPER_ADMIN (solo uno por script); contraseña por variable o prompt oculto; `--confirm` en producción; script de reset 2FA del SUPER_ADMIN | Sí | Permitir varios SUPER_ADMIN por script |
| B-20 | Publicar el contrato de este §2 a HU-2.1 (Jamh Muñoz) **antes** de implementar (paso 0); la tarjeta de Trello sigue sin verificar (D-12) | Sí | Implementar y ajustar después |
| B-21 | Fallos de step-up en rutas autenticadas ⇒ **400**; fallos de login/2FA/enrolamiento ⇒ 401 genérico | Sí | 401 en todos |
| B-22 | **Impacto en Yesid:** cambian `common/` (`DomainError`, filtro, `PasswordHasher`, decoradores, `Actor`, `Role`), `schema.prisma`, `app.setup.ts` y **todas las rutas pasan a estar protegidas por defecto** (las suyas necesitarán `@Public()` o `@Roles()`). Hoy no tiene HU en curso (`team-progress.md`); avisarle antes de que empiece HU-3.1 u otra | Avisarle | — |

## 3. Implementación

Implementado por: backend-implementador · Integrante: Santiago Otalora · Fecha: 2026-12-18 · Sin commit (lo decide el responsable).

### 3. Implementación — HU-2.2
- **Archivos (por capa):**
  - `common/`: `domain/role.ts`, `domain/password-policy.ts` (+spec), `domain/domain-error.ts` (kinds nuevos + `retryAfterSeconds`), `application/actor.ts`, `application/password-hasher.ts` (+`compare`), `infrastructure/bcrypt-password-hasher.ts` (+spec), `infrastructure/password-hasher.module.ts` (global), `presentation/all-exceptions.filter.ts` (+spec; 401/403/404/429 y `Retry-After`), `public.decorator.ts`, `roles.decorator.ts`, `current-actor.decorator.ts`.
  - `modules/auth/domain/`: `auth-user.ts` (`LoginCandidate`, `ActorState`, `toActorState`), `login-policy.ts` (+spec), `auth-limits.ts` (D-6 con 20 por IP y 5 por cuenta, D-7), `recovery-code.ts` (+spec), `auth-errors.ts`, puertos `auth-user.repository.ts`, `refresh-token.repository.ts`, `login-attempts.repository.ts`, `auth-audit-log.ts`.
  - `modules/auth/application/`: puertos `auth-tokens.ts`, `totp.ts`, `totp-secret-cipher.ts`, `opaque-tokens.ts`; servicios `session-issuer.service.ts`, `totp-checker.service.ts`; casos de uso `login`, `complete-mfa-login`, `start-totp-enrollment`, `confirm-totp-enrollment`, `refresh-session`, `logout`, `logout-all`, `get-current-user`, `regenerate-recovery-codes`, `reset-own-two-factor`, `reset-admin-two-factor`, `authenticate-access-token` (con specs: `login`, `complete-mfa-login`, `enrollment.use-cases`, `refresh-session`, `two-factor-management.use-cases`).
  - `modules/auth/infrastructure/`: `prisma-auth-user.repository.ts` (+spec), `prisma-refresh-token.repository.ts`, `prisma-login-attempts.repository.ts` (SQL atómico `INSERT … ON CONFLICT`), `prisma-auth-audit-log.ts`, `jwt-auth-tokens.ts` (+spec), `otplib-totp.ts` (+spec), `aes-gcm-totp-secret-cipher.ts` (+spec), `node-opaque-tokens.ts` (+spec).
  - `modules/auth/presentation/`: `auth.controller.ts`, `two-factor.controller.ts`, `refresh-cookie.ts` (+spec), `guards/jwt-auth.guard.ts` y `guards/roles.guard.ts` (+`guards.spec.ts`), `dto/requests.dto.ts`, `dto/responses.dto.ts`; `auth.module.ts`.
  - HU-01 sin PIN: `companies/presentation/dto/register-company.request.dto.ts`, `companies/application/register-company.use-case.ts`, `companies/domain/company-registration.repository.ts`, `companies/infrastructure/prisma-company-registration.repository.ts`, `companies.module.ts`, `companies.controller.ts` (`@Public()`), `health.controller.ts` (`@Public()`) y sus specs.
  - Transversal: `app.module.ts` (`PasswordHasherModule`, `AuthModule`), `app.setup.ts` (cookie-parser, `trust proxy`, `addBearerAuth`), `config/env.validation.ts` (+spec), `eslint.config.mjs`, `.env.example`, `prisma/schema.prisma`.
  - Scripts: `scripts/cli.ts`, `scripts/bootstrap-super-admin.ts`, `scripts/reset-super-admin-2fa.ts`, `scripts/backfill-default-company.ts` (usa `cli.ts`, mismo comportamiento); scripts npm `bootstrap:super-admin` y `reset-2fa:super-admin`.
  - Pruebas: `test/setup-env.ts`, `test/helpers/{test-prisma,auth-flow,auth-fakes,super-admin,register-payload}.ts`, `auth-login`, `auth-two-factor`, `auth-session`, `auth-guards`, `auth-tenancy`, `auth-rate-limit`, `scripts`, `legacy-compat` y `companies-register` (`*.int-spec.ts`).
- **Migraciones:** `20261218150000_add_auth_two_factor` (generada con `prisma migrate dev --create-only` y renombrada a la marca de tiempo del diseño). Contiene solo lo permitido: `ALTER TYPE "UserRole" ADD VALUE 'SUPER_ADMIN'`, 4 columnas nuevas en `User` y las tablas `RefreshToken`, `RecoveryCode`, `AuthRateLimit` con sus índices y FK en cascada. Aplicada a `nomiflex_dev` con `npm run db:migrate`; `db:check` sin diferencias. **No se ejecutó el bootstrap contra ninguna BD** (B-15); el SUPER_ADMIN solo se crea en `nomiflex_test` desde las pruebas.
- **Dependencias añadidas (versión exacta, B-1):** `@nestjs/jwt` 12.0.5 (JWT HS256 con Nest), `otplib` 13.6.0 (TOTP RFC 6238), `cookie-parser` 1.4.7 (lee la cookie httpOnly del refresh) y `@types/cookie-parser` 1.4.10 (dev).
- **API real de otplib 13.6.0:** la API funcional de nivel superior (`generateSecret({ length })`, `generateURI`, `verify`) acepta `epochTolerance` y `afterTimeStep` y devuelve `timeStep`; **no hizo falta `@otplib/totp`**. `generateURI` omite `algorithm/digits/period` cuando son los valores por defecto, así que `keyUri` los añade explícitos para cumplir el contrato.
- **Variables de entorno nuevas:** `JWT_ACCESS_SECRET`, `JWT_MFA_SECRET`, `TOTP_ENCRYPTION_KEY`, `TOTP_ENCRYPTION_KEY_VERSION`, `AUTH_COOKIE_SECURE`, `AUTH_COOKIE_SAMESITE`, `TRUST_PROXY` (esquema, `.env.example` con valores ficticios y `backend/.env` local con valores de desarrollo generados al azar, sin mostrarlos).
- **Tests:**
  - Unitarios: 192 (antes 61). Dominio (`login-policy`, `recovery-code`, `password-policy`), adaptadores (AES-GCM: ida y vuelta, IV distinto, etiqueta/AAD/clave/versión; otplib: ±1 paso, replay, formato, URI; JWT: expirado, secreto cruzado, `alg: none`, propósito cruzado; tokens opacos), casos de uso con puertos simulados, guards, cookie y repositorio de usuarios (búsqueda insensible con `take: 2`).
  - Integración: 96 (antes 37), 11 archivos. `auth-login`, `auth-two-factor`, `auth-session`, `auth-guards`, `auth-rate-limit` (con `RATE_LIMIT_ENABLED=true` y `TRUST_PROXY=1`), `scripts` (bootstrap y reset CLI sobre `nomiflex_test`), `legacy-compat` (INSERT estilo Next y cascada) y `companies-register` (sin PIN; `admin.pin` → 400).
  - **Aislamiento entre dos empresas** (`auth-tenancy.int-spec.ts`): `me` de A y de B sin cruzar empresas, JWT solo con su `companyId`, `companyId`/`role` en el cuerpo → 400, ADMIN de A sobre el reset de B → 403 y B conserva su 2FA, `logout-all` de A no afecta a B, la cookie de A en `refresh` devuelve solo a A, empresa A inactiva → ADMIN/EMPLOYEE de A 401 y B sigue entrando, SUPER_ADMIN con `companyId: null`; en `auth-rate-limit`: cuenta A bloqueada y cuenta B entra desde otra IP.
  - Las pruebas de TOTP adelantan el reloj falso (solo `Date`) 30 s por código para obtener un paso nuevo y respetar el anti-replay sin esperas reales.
- **Verificación (2026-12-18):** test ✅ 192/192 · test:int ✅ 96/96 (`nomiflex_test`, con `migrate reset` por consentimiento de Santiago) · lint ✅ · build ✅ · db:check ✅ sin diferencias. Prueba manual de los scripts: `bootstrap:super-admin` sin datos o sin TTY, sin contraseña y en producción sin `--confirm` salen con código 1 sin tocar la BD; `reset-2fa:super-admin` sin `--confirm` o sin `--email` igual. La parte con BD (crea SUPER_ADMIN, segunda ejecución falla, login → enrolamiento, reset CLI → vuelve a enrolamiento) se probó con las mismas funciones en `scripts.int-spec.ts` sobre `nomiflex_test`.
- **memory.md:** entradas feat(HU-2.2) auth, build (dependencias), chore (variables), feat (migración) y refactor/test de HU-01 sin PIN; pendientes actualizados.
- **Desviaciones del diseño (ninguna cambia el contrato HTTP ni la seguridad):**
  1. **Reuso de refresh:** solo `rotatedAt` presente dispara el cierre de todas las sesiones (reuso). Un token con `revokedAt` pero sin `rotatedAt` (logout, reset) responde 401 sin tocar las otras sesiones. El §2 decía "`rotatedAt`/`revokedAt` ⇒ reuso", pero su propia prueba exige que tras `logout` la otra sesión siga viva.
  2. DTOs agrupados en `dto/requests.dto.ts` y `dto/responses.dto.ts` en lugar de un archivo por DTO.
  3. `OpaqueTokens` gana `newFamilyId()` (el servicio de aplicación no puede importar `node:crypto`; lo exige la regla de capas).
  4. `start-totp-enrollment` también consulta el bloqueo por IP (el §2 solo lo pedía en el resto), para que `setup` no sea una vía sin límite por IP.
  5. `PrismaLoginAttemptsRepository.recordFailure` usa `$queryRaw … RETURNING "lockedUntil"` (en vez de `$executeRaw`) para saber si el fallo provocó un bloqueo nuevo y poder auditar `AUTH_LOCKED`.
  6. `password-policy.ts` exporta además `PASSWORD_MAX_BYTES = 72`; ESLint prohíbe también `crypto` (sin `node:`) en `domain/` y `application/`.
  7. Se añadió `test/helpers/auth-fakes.ts` (dobles de los puertos) para las specs unitarias de auth.
  8. `admin.pin` en el registro devuelve 400 con el mensaje que ya producía la fábrica para campos no permitidos (en inglés: `property pin should not exist`, igual que `companyId`); no se tradujo para no cambiar HU-01 más de lo pedido.
- **Pendientes derivados:** B-15 (no crear SUPER_ADMIN en la BD compartida hasta que el frontend regenere su cliente Prisma con el enum); avisar a Yesid (B-22) antes de su próxima HU: todas las rutas nuevas llevan `@Public()` o `@Roles()` implícito (autenticadas por defecto); actualizar RF-06 y `decisions.md` §4 (PIN → 2FA); `TRUST_PROXY` y `AUTH_COOKIE_*` según el despliegue; backfill de Action Fitness (B-18: usuarios heredados sin `companyId` no entran); añadir el 2FA a las tarjetas de Trello; generar y guardar los secretos de producción (perder `TOTP_ENCRYPTION_KEY` obliga a reinscribir el 2FA).

### Correcciones de la Revisión 1 (2026-12-18)
1. `config/env.validation.ts` (+spec): con `NODE_ENV=production` se rechazan `JWT_ACCESS_SECRET`/`JWT_MFA_SECRET` con prefijo `cambia-esto` y la clave TOTP de 32 bytes en cero (los valores de `.env.example`), con mensaje claro. Sin cambios en development/test.
2. §2 Contrato HTTP, "Reglas para el cliente" regla 7: anti-replay TOTP en el mismo intervalo de 30 s (rutas y respuestas sin cambios).
3. §2 `refresh-session.use-case.ts`: solo `rotatedAt` ⇒ reuso; `revokedAt` sin `rotatedAt` ⇒ 401 sin afectar otras sesiones.

### Refactor 2026-12-19: contador de intentos con Prisma
- **Pedido por:** Santiago Otalora, aplicando `AGENTS.md` §3.4 (opción simple primero, Prisma normal antes que SQL crudo).
- **Cambio:** `PrismaLoginAttemptsRepository.bump` ya no usa `$queryRaw` (`INSERT … ON CONFLICT`). Ahora: `findUnique` -> si bloqueo vigente no toca -> `upsert` a 1 (sin fila o ventana de 15 min vencida) o `update` con `failures: { increment: 1 }` (atómico en la BD) -> si llega al máximo, `update` con `lockedUntil = now + LOCK_S` y `failures: 0`.
- **Sin cambios:** puerto `LoginAttemptsRepository`, límites (5 cuenta / 20 IP), ventana y bloqueo de 15 min, claves `ip:`/`acct:`, `RATE_LIMIT_ENABLED=false`, `recordFailure` devuelve true si bloqueó ahora. Esto sustituye el punto 5 de las desviaciones anteriores (`$queryRaw … RETURNING`).
- **Carrera residual aceptada:** dos peticiones simultáneas justo al crear la fila o al vencer la ventana pueden dejar el contador en 1; como mucho se cuenta un fallo menos. Los fallos simultáneos dentro de la ventana no se pierden (incremento atómico).
- **Tests:** nuevo `prisma-login-attempts.repository.spec.ts` (primer fallo, bloqueo al 5.º, bloqueo vigente sin tocar, ventana vencida, tras bloqueo, solo IP, desactivado); `test/auth-rate-limit.int-spec.ts` sin cambios.
- **Guía:** `docs/guias/HU-2.2-guia-estudio.md` §6 actualizada.

## 4. Revisión 1

Revisión de: HU-2.2 · Implementado por: Santiago Otalora · Fecha: 2026-12-18 — **APROBADO**

- Verificación: test 192/192 ✅ · test:int 96/96 ✅ (nomiflex_test, 4 migraciones) · lint ✅ · build ✅ · db:check ✅. Scripts no ejecutados contra BD real (B-15). `.env` ignorado; `.env.example` con valores ficticios.
- Seguridad verificada: JWT HS256 fijado con issuer/audience y confirmación en BD (`tv`, estado, empresa); refresh opaco SHA-256 con rotación condicional y cierre total ante reuso; cookie httpOnly/Secure/SameSite/Path + Origin; TOTP ±1 paso y anti-replay; AES-256-GCM con AAD=userId; 10 códigos de 80 bits; 401 genérico y hash ficticio; rate limit 5/cuenta y 20/IP con 429 + Retry-After; guards globales y @Public justificado; política de empresa inactiva/sin companyId; scripts sin valores por defecto; migración aditiva; logs sin secretos; HU-01 sin PIN; prueba de dos empresas.
- Desviaciones 1–8 del §3: aceptables (la 8 con nota cosmética).
- Hallazgos (ninguno bloqueante ni importante):
  1. [menor] `.env.example` / `env.validation.ts`: los secretos de ejemplo pasan la validación; en producción rechazar los valores de ejemplo.
  2. [menor] Dos operaciones TOTP en el mismo intervalo de 30 s fallan por anti-replay: documentarlo en el contrato para HU-2.1.
  3. [menor] §2 dice "rotatedAt/revokedAt ⇒ reuso"; actualizar según la desviación 1.
- Mejoras opcionales: 400 de `admin.pin` en español; `challengeToken` no es de un solo uso (aceptado B-9); bloqueo de cuenta por terceros (aceptado D-6).
- Pendientes del responsable: B-15, B-22 (aviso a Yesid ya en team-progress), RF-06/decisions.md §4, Trello, secretos/TRUST_PROXY/AUTH_COOKIE_* del despliegue, backfill (B-18).

## 4. Revisión 2

Revisión de: HU-2.2 (verificación de correcciones) · Implementado por: Santiago Otalora · Fecha: 2026-12-18 — **APROBADO**

- Verificación: test 195/195 ✅ · test:int 96/96 ✅ · lint ✅ · build ✅.
- Corrección 1 (secretos de ejemplo rechazados en producción, con spec), 2 (regla 7 de anti-replay en el contrato) y 3 (§2 refresh-session) verificadas. Sin hallazgos ni sobreingeniería.

## 4. Revisión 3

Revisión de: HU-2.2 (refactor del contador de intentos) · Implementado por: Santiago Otalora · Fecha: 2026-12-19 — **APROBADO**

- Verificación: test 202/202 ✅ · test:int 96/96 ✅ · lint ✅ · build ✅.
- Misma semántica que el SQL anterior; sin `$queryRaw` en auth; cumple AGENTS §3.4; la guía §6 coincide con el código.
- Concurrencia: `upsert` por `@id` se traduce a INSERT … ON CONFLICT nativo (sin riesgo de 500 por P2002, según documentación de Prisma); el bloqueo no se puede eludir. Carrera residual: como mucho un fallo menos al crear la fila o al vencer la ventana.
- Hallazgos menores: precisar el texto de la carrera (aplicado por el orquestador en el comentario de `bump`, la guía §6, §3 y memory.md); peticiones en vuelo y tests con BD simulada sin cambios (no son regresión).
