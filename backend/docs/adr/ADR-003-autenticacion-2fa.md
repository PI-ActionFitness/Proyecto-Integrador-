# ADR-003 — Autenticación: JWT, 2FA TOTP, cookies y almacén de intentos

- **Estado:** Aceptada (Santiago Otalora, 2026-12-18; B-3 con umbral por IP de 20)
- **Fecha:** 2026-12-18
- **HU:** HU-2.2
- **Relacionado:** D-01, D-04, D-07 (`backend/AGENTS.md` §1.2); `backend/AGENTS.md` §2 y §6; `backend/docs/hu/HU-2.2.md` §1 (D-1..D-13) y §2 (B-1..B-22);
  `backend/memory.md` → Decisiones pendientes 8 (despliegue sin decidir)

## Contexto
HU-2.2 necesita firmar tokens de acceso, verificar códigos TOTP de Google Authenticator, leer el refresh token de una cookie
`httpOnly` y limitar intentos por IP y por cuenta con un almacén compartido entre instancias. Ninguna de esas piezas existe en
`backend/` (HU-01 solo instaló bcryptjs y `@nestjs/throttler` en memoria). Hechos verificados en npm el 2026-12-18:

- `@nestjs/jwt` 12.0.5 (`latest`): ESM, peer `@nestjs/common ^8 || … || ^12`, depende de `jsonwebtoken` 9.0.3.
- `otplib` 13.6.0 (`latest`, 2026-10-31): reescritura v13, ESM + CJS, MIT, RFC 4226/6238, compatible con Google Authenticator;
  plugins por defecto `@noble/hashes` y `@scure/base` (auditados). `verify` devuelve `{ valid, delta, timeStep }` y admite
  `epochTolerance` (ventana) y `afterTimeStep` (anti-replay). Exige secretos de al menos 16 bytes.
- `cookie-parser` 1.4.7 (MIT, sin cambios desde 2024; estable) y `@types/cookie-parser` 1.4.10. Express 5 no trae parser de cookies.
- `@nest-lab/throttler-storage-redis` 1.2.0 declara peer `@nestjs/common` hasta `^11` (no Nest 12) y requiere `ioredis` y un servidor Redis.
  No hay Redis ni Docker en el proyecto y el despliegue no está decidido (memory pendiente 8).
- Node 24 trae `node:crypto` con AES-256-GCM, `randomBytes`, `createHash` y `timingSafeEqual`.

## Decisión
1. **JWT con `@nestjs/jwt` 12.0.5**, HS256 fijado en firma y verificación (`algorithms: ['HS256']`), `iss`/`aud` fijos.
   Dos secretos distintos: `JWT_ACCESS_SECRET` (access token) y `JWT_MFA_SECRET` (challenge de 2FA y token de enrolamiento), para que
   un token de MFA nunca pase el guard de acceso aunque se confunda el `aud`.
2. **TOTP con `otplib` 13.6.0** (API funcional): SHA-1, 6 dígitos, 30 s, secreto de 20 bytes en Base32, `epochTolerance: 30` (±1 paso)
   y `afterTimeStep = último paso usado` (anti-replay), más una actualización condicional en BD para carreras. No se implementa RFC 6238 propio.
3. **Cifrado del secreto TOTP con AES-256-GCM de `node:crypto`** (sin dependencia): IV aleatorio de 12 bytes, etiqueta de 16 bytes,
   AAD = id del usuario, formato con versión de clave `v<n>.<iv>.<tag>.<ct>` (base64url). Clave `TOTP_ENCRYPTION_KEY` (32 bytes en base64)
   y `TOTP_ENCRYPTION_KEY_VERSION`.
4. **Refresh token opaco** de 32 bytes (`randomBytes`, base64url), guardado como SHA-256; viaja en cookie `httpOnly` leída con
   **`cookie-parser` 1.4.7** (sin firma: el valor ya es aleatorio y se valida contra la BD).
5. **Almacén de intentos y bloqueo en PostgreSQL** (tabla `AuthRateLimit`, upsert atómico `INSERT … ON CONFLICT`), no Redis.
   Cubre "5 fallos / 15 min por IP y por cuenta, bloqueo 15 min" (D-6) y es compartido entre instancias porque vive en la BD.
   El `ThrottlerGuard` global en memoria de HU-01 se mantiene como primera línea contra ráfagas (no es la única defensa, AGENTS §8.1).
6. Códigos de recuperación: 80 bits aleatorios por código, guardados como SHA-256 (sin bcrypt: la entropía lo hace innecesario y bcrypt
   sobre 10 códigos costaría ~2,5 s por intento).

## Alternativas consideradas
- **`jose` en lugar de `@nestjs/jwt`:** sin integración Nest; `@nestjs/jwt` ya figuraba como "Propuesto" en AGENTS §2.
- **`otpauth` 9.6.0:** válido, pero no trae anti-replay por paso; habría que calcular el paso a mano. `otplib` lo resuelve.
- **RFC 6238 propio:** pocas líneas, pero criptografía propia sin auditoría; el análisis lo permitía solo como alternativa.
- **Redis (`@nest-lab/throttler-storage-redis`):** no declara Nest 12, exige un servicio nuevo (sin Docker ni despliegue decidido). Se
  reconsidera si el despliegue usa varias instancias con mucho tráfico; el puerto `LoginAttempts` permite cambiar el adaptador.
- **`ThrottlerStorage` propio sobre Prisma para todo el throttler:** más código y una escritura en BD por cada petición de la API.
- **Leer la cookie a mano desde `req.headers.cookie`:** evita una dependencia, pero reimplementa un parser con casos borde.
- **Contador de bloqueo en columnas de `User`:** no cubre correos inexistentes (permitiría enumerar cuentas por la diferencia 401/429).

## Consecuencias
- Dependencias nuevas: `@nestjs/jwt` 12.0.5, `otplib` 13.6.0, `cookie-parser` 1.4.7 (prod) y `@types/cookie-parser` 1.4.10 (dev),
  versiones exactas. Se anotan en `memory.md` al instalarlas.
- Variables nuevas obligatorias: `JWT_ACCESS_SECRET`, `JWT_MFA_SECRET`, `TOTP_ENCRYPTION_KEY` (la app no arranca sin ellas).
- Perder `TOTP_ENCRYPTION_KEY` obliga a reinscribir el 2FA de todos los usuarios; debe guardarse como secreto del despliegue.
- La BD recibe una escritura por intento fallido de login (acotada por el límite por IP).
- El ESLint de capas añade `@nestjs/jwt`, `otplib`, `cookie-parser` y `node:crypto` a los imports prohibidos en `domain/` y `application/`.
