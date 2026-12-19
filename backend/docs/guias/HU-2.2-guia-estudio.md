# Guía de estudio — HU-2.2 Autenticación y 2FA

Para: equipo backend (nivel junior). Objetivo: entender **qué hace** el módulo `auth`, **por qué** y **en qué orden leerlo**.
No hace falta leerlo todo de una vez: sigue las etapas; cada una se entiende sin la siguiente.

Archivos base: `backend/src/modules/auth/` y `backend/src/common/`. Decisiones: `backend/docs/hu/HU-2.2.md` (§1 análisis, §2 diseño) y `backend/docs/adr/ADR-003-autenticacion-2fa.md`.

---

## 0. La idea en un párrafo

Un usuario manda correo y contraseña. Si es **empleado**, recibe directamente su "pase" (token) para usar la API.
Si es **ADMIN o SUPER_ADMIN**, además tiene que escribir el código de 6 dígitos de **Google Authenticator**.
Con el pase, cada petición pasa por un **portero** (guard) que revisa que el pase sea válido y que el usuario tenga el **rol** necesario.
El pase dura 15 minutos; para no pedir la contraseña cada 15 minutos existe un segundo token, el **refresh**, que vive en una cookie y sirve para pedir un pase nuevo.

---

## 1. Glosario (léelo primero)

| Término | Qué es, en simple |
|---|---|
| **JWT / access token** | Un texto firmado con un secreto del servidor que dice "soy el usuario X, rol Y, empresa Z". Si alguien lo modifica, la firma deja de cuadrar. Dura 15 min. Se manda en la cabecera `Authorization: Bearer <token>`. |
| **Claims** | Los datos que van dentro del JWT: `sub` (id del usuario), `role`, `companyId`, `employeeId`, `tv`. |
| **`tv` / `tokenVersion`** | Un número guardado en el usuario. Si cambia (por ejemplo, al reiniciar el 2FA), todos los JWT viejos, que traen el `tv` anterior, dejan de servir. Es el "botón de cerrar todo". |
| **Refresh token** | Un texto aleatorio largo (no es JWT) que vive en una cookie. Sirve para pedir un access token nuevo sin volver a escribir la contraseña. En la BD solo se guarda su **hash**, nunca el texto. |
| **Rotación** | Cada vez que usas el refresh, te dan uno nuevo y el viejo queda marcado como "ya usado" (`rotatedAt`). |
| **Reuso** | Si alguien usa un refresh que ya se había rotado, significa que alguien lo copió: se cierran **todas** las sesiones de ese usuario. |
| **Cookie httpOnly** | Una cookie que el JavaScript del navegador **no puede leer**. Así, si hay un script malicioso en la página, no puede robar el refresh. |
| **Hash** | Transformación de un sentido: de la contraseña sale un texto, pero del texto no se puede sacar la contraseña. Usamos **bcrypt** para contraseñas y **SHA-256** para tokens aleatorios. |
| **TOTP / Google Authenticator** | El celular y el servidor comparten un **secreto**. Con ese secreto y la hora actual, los dos calculan el mismo código de 6 dígitos, que cambia cada 30 s. |
| **Paso (step)** | El número de "bloque de 30 segundos" desde 1970. Cada código pertenece a un paso. |
| **Anti-replay** | Guardamos el último paso usado por el usuario (`totpLastUsedStep`). Un código de ese paso o de uno anterior se rechaza: un código no se puede usar dos veces. |
| **Cifrado AES-256-GCM** | A diferencia del hash, el cifrado **sí se puede revertir**, pero solo con la clave (`TOTP_ENCRYPTION_KEY`). Lo usamos para el secreto TOTP, porque el servidor necesita leerlo para comprobar códigos. |
| **Guard** | Clase de NestJS que decide si una petición puede llegar al controlador. |
| **Decorador** | Las etiquetas con `@` (`@Public()`, `@Roles('ADMIN')`). Marcan una ruta para que el guard sepa qué hacer. |
| **Puerto / adaptador** | El puerto es una clase abstracta en `domain/` o `application/` ("necesito algo que guarde usuarios"). El adaptador es la implementación real en `infrastructure/` ("lo hago con Prisma"). Es el patrón del proyecto (D-06). |

---

## 2. Orden de lectura recomendado

Cada etapa dice qué archivo abrir y qué buscar. Lee primero los archivos cortos.

### Etapa 1 — Las reglas (sin NestJS ni base de datos)
1. `src/common/domain/role.ts` — los 3 roles.
2. `src/common/application/actor.ts` — el `Actor`: quién hace la petición. Fíjate en la regla "`companyId` es null solo si es SUPER_ADMIN".
3. `src/modules/auth/domain/login-policy.ts` — **el archivo más importante para empezar**. Dos funciones:
   - `canLogIn`: ¿este usuario puede tener sesión hoy? (activo, con empresa activa, empleado activo).
   - `requiresTwoFactor`: ¿necesita Google Authenticator? (ADMIN y SUPER_ADMIN).
4. `src/modules/auth/domain/auth-limits.ts` — los números: 15 min de token, 5 fallos por cuenta, 20 por IP, bloqueo de 15 min.
5. `src/modules/auth/domain/auth-errors.ts` — los errores (401, 429…). Todos los fallos de login dan el **mismo** mensaje para no revelar si el correo existe.

### Etapa 2 — El login (el flujo principal)
6. `src/modules/auth/application/login.use-case.ts` — léelo de arriba abajo con el diagrama de la sección 3.
7. `src/modules/auth/application/session-issuer.service.ts` — cómo se "entrega" una sesión: crea el refresh, lo guarda (solo el hash) y firma el access.
8. `src/modules/auth/application/complete-mfa-login.use-case.ts` — el segundo paso: el código de 6 dígitos o un código de recuperación.
9. `src/modules/auth/presentation/auth.controller.ts` — las rutas HTTP. El controlador **no tiene lógica**: recibe, llama al caso de uso y arma la respuesta y la cookie.

### Etapa 3 — Cómo se protege cada petición
10. `src/common/presentation/public.decorator.ts` y `roles.decorator.ts` — las etiquetas.
11. `src/modules/auth/presentation/guards/jwt-auth.guard.ts` — el portero 1: si la ruta no es `@Public()`, exige `Bearer <token>`.
12. `src/modules/auth/application/authenticate-access-token.use-case.ts` — verifica el JWT y **vuelve a mirar la BD** (`tv`, estado, empresa). Por eso desactivar un usuario lo saca al instante.
13. `src/modules/auth/presentation/guards/roles.guard.ts` — el portero 2: compara el rol del actor con `@Roles(...)`.
14. `src/modules/auth/auth.module.ts` — al final, las líneas `APP_GUARD`: así los dos porteros se aplican a **toda** la API.

### Etapa 4 — Sesiones largas (refresh)
15. `src/modules/auth/presentation/refresh-cookie.ts` — cómo se pone, lee y borra la cookie.
16. `src/modules/auth/application/refresh-session.use-case.ts` — rotación y detección de reuso (sección 4).
17. `logout.use-case.ts` y `logout-all.use-case.ts` — cerrar una sesión o todas.

### Etapa 5 — Google Authenticator
18. `src/modules/auth/application/start-totp-enrollment.use-case.ts` — genera el secreto y el `otpauth://` (el frontend dibuja el QR).
19. `src/modules/auth/application/confirm-totp-enrollment.use-case.ts` — el usuario escribe el primer código; si es correcto se activa y se entregan 10 códigos de recuperación.
20. `src/modules/auth/application/totp-checker.service.ts` — descifra el secreto, verifica el código y marca el paso como usado.
21. `src/modules/auth/infrastructure/otplib-totp.ts` — la librería `otplib` hace la matemática del código.
22. `src/modules/auth/infrastructure/aes-gcm-totp-secret-cipher.ts` — cifrar y descifrar el secreto (sección 5).

### Etapa 6 — Lo demás (cuando ya entiendas lo anterior)
- `regenerate-recovery-codes`, `reset-own-two-factor`, `reset-admin-two-factor` — gestión del 2FA.
- `infrastructure/prisma-*.repository.ts` — las consultas a la BD.
- `infrastructure/prisma-login-attempts.repository.ts` — el contador de intentos. **Ojo:** es la parte con más lógica del módulo; usa Prisma normal (sección 6).
- `src/scripts/bootstrap-super-admin.ts` y `reset-super-admin-2fa.ts` — scripts de consola.
- `prisma/migrations/20261218150000_add_auth_two_factor/migration.sql` — qué se agregó a la BD.

---

## 3. Flujo completo: un ADMIN inicia sesión

```
Frontend                         Backend
--------                         -------
POST /auth/login {email, pass} → LoginUseCase
                                  1. ¿IP o cuenta bloqueada?        → 429
                                  2. Busca el usuario por correo
                                  3. bcrypt.compare SIEMPRE (aunque no exista: hash ficticio)
                                  4. ¿falla algo o canLogIn = false? → suma fallo, 401 genérico
                                  5. ¿Es EMPLOYEE?                   → sesión directa (fin)
                                  6. ¿Tiene 2FA activo?
                                       sí → challengeToken (JWT de 5 min)
                                       no → enrollmentToken (JWT de 10 min)
← { mfaRequired: true, challengeToken }

POST /auth/login/2fa            → CompleteMfaLoginUseCase
   {challengeToken, totpCode}     1. Verifica el challengeToken (firma, 5 min, tv)
                                  2. TotpChecker: descifra secreto, verifica código, marca paso
                                  3. ¿falla? → suma fallo, 401
                                  4. Limpia el contador de la cuenta
                                  5. SessionIssuer: crea refresh (hash en BD) + firma access
← { accessToken, user }  +  Set-Cookie: nomiflex_rt=<refresh>
```

Preguntas para comprobar que lo entendiste:
- ¿Por qué el paso 3 compara la contraseña aunque el usuario no exista? *(Para que la respuesta tarde lo mismo y nadie pueda adivinar qué correos existen midiendo el tiempo.)*
- ¿Por qué en el paso 6 no se limpia el contador de intentos? *(Saber la contraseña no debe reiniciar los intentos del código de 6 dígitos.)*

---

## 4. Refresh: rotación y reuso

```
Día 1: login → refresh A (guardado como hash)
15 min después: POST /auth/refresh con A → A se marca rotatedAt, se entrega B
Más tarde:      POST /auth/refresh con B → B rotado, se entrega C
Si alguien usa A otra vez → A ya tiene rotatedAt → REUSO → se cierran TODAS las sesiones (401)
```

Casos en `refresh-session.use-case.ts`:
- Token desconocido → 401.
- Token con `rotatedAt` → reuso → cerrar todo.
- Token revocado (logout) o vencido → 401, **sin** cerrar las demás sesiones.
- Usuario ya no puede entrar (`canLogIn` falso) → se revoca esa familia, 401.
- Todo bien → rota y entrega uno nuevo.

Por eso el frontend debe hacer **un solo refresh a la vez**: dos al mismo tiempo con la misma cookie parecen un reuso.

---

## 5. ¿Por qué cifrar el secreto TOTP y no hashearlo?

- La contraseña se **hashea**: al entrar solo necesitamos comparar, nunca leerla.
- El secreto TOTP se **cifra**: para comprobar un código necesitamos el secreto original, así que debe poder recuperarse… pero solo con la clave del servidor.

Formato guardado: `v1.<iv>.<tag>.<texto cifrado>`
- `v1`: versión de la clave (para poder cambiarla en el futuro).
- `iv`: número aleatorio distinto cada vez (el mismo secreto cifrado dos veces da textos distintos).
- `tag`: sello que detecta si alguien modificó el texto.
- Se usa el **id del usuario** como dato extra (AAD): un secreto copiado a la fila de otro usuario no se puede descifrar.

---

## 6. El contador de intentos (Prisma normal)

`prisma-login-attempts.repository.ts`, método privado `bump`. Se llama una vez por la IP y otra por la cuenta (si hay correo). Lee el código con estos pasos al lado:
1. `findUnique` trae la fila del contador (`ip:<ip>` o `acct:<hash del correo>`), o nada si es la primera vez.
2. Si la fila está **bloqueada y vigente** (`lockedUntil` es futuro), no se hace nada y se devuelve `false`.
3. Si no hay fila, o su ventana (`windowStartedAt`) tiene más de 15 min, se usa `upsert` para dejarla en **1 fallo** con ventana nueva (`upsert` = crear si no existe, actualizar si existe).
4. Si la ventana sigue vigente, se hace `update` con `failures: { increment: 1 }`. Eso le dice a la base de datos "suma 1 al valor que tengas", así que si llegan dos fallos a la vez ambos se suman (no leemos el número en Node para sumarlo nosotros).
5. Si el número resultante llega al máximo (5 por cuenta, 20 por IP), otro `update` pone `lockedUntil` = ahora + 15 min y el contador a 0. Se devuelve `true` (así se audita `AUTH_LOCKED`).

**Antes** esto era una sola sentencia SQL crudo (`INSERT … ON CONFLICT`). Se cambió (refactor del 2026-12-19, regla `AGENTS.md` §3.4) porque es más fácil de leer y se comporta igual.

**Único caso raro que queda:** si dos peticiones llegan a la vez justo cuando se crea la fila o vence la ventana, las dos pueden dejar el contador en 1. El efecto es como mucho un fallo menos contado; se aceptó por simplicidad.

Pruebas: `prisma-login-attempts.repository.spec.ts` (unitaria, con una tabla simulada en memoria) y `test/auth-rate-limit.int-spec.ts` (con BD real).

---

## 7. Cómo probarlo tú mismo

1. `cd backend && npm run start:dev` y abre `http://localhost:3001/api/docs` (Swagger).
2. Registra una empresa (`POST /companies/register`): crea un ADMIN sin 2FA.
3. `POST /auth/login` con ese correo → recibirás `enrollmentToken`.
4. `POST /auth/2fa/setup` → copia `manualEntryKey` en Google Authenticator ("Introducir clave de configuración").
5. `POST /auth/2fa/verify-setup` con el código del celular → recibirás el `accessToken` y 10 códigos de recuperación.
6. Pulsa **Authorize** en Swagger, pega el token y prueba `GET /auth/me`.

Pruebas automáticas para leer como ejemplos de uso: `test/auth-login.int-spec.ts` (el flujo completo) y `test/auth-tenancy.int-spec.ts` (aislamiento entre dos empresas).

---

## 8. Ejercicios sugeridos

1. Explica con tus palabras por qué un EMPLOYEE desactivado pierde el acceso al instante aunque su JWT no haya vencido. *(Pista: etapa 3, archivo 12.)*
2. Busca dónde se decide que un SUPER_ADMIN no puede tener `companyId`.
3. Cambia temporalmente `MAX_ACCOUNT_FAILURES` a 3 en `auth-limits.ts`, corre `npm run test:int` y mira qué prueba falla y por qué. Luego déjalo como estaba.
4. Dibuja en papel el flujo de un usuario que perdió el celular y entra con un código de recuperación.
