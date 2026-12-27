> **Migración documental (2026-12-17):** contenido trasladado desde `nomiflex-docs /nomiflex-cerebro-docs/permisos-seguridad.md`. La fecha y referencia de verificación del documento original se conservan como contexto histórico; no considerar sus métricas ni su estado como revalidados contra el HEAD actual. Consultar [estado actual](../status/current-status.md) y reauditar antes de tomar decisiones de implementación.

# Permisos y Seguridad — Nomiflex

> **Fuente heredada:** revisión en `frontend @ 53fb943` (histórica). **Revalidación estática:** `frontend @ 7ee22d738c54f893a917084c4e34b5bd20808ca1` (2026-12-17). Consultar la [auditoría API y seguridad](../audits/backend/2026-12-17-api-security-review.md) para hallazgos actualizados.

## Roles

### EMPLOYEE

- Puede iniciar sesión si la cuenta está `ACTIVE` y el empleado asociado (`isActive`) está activo.
- Puede consultar únicamente sus propios turnos (el backend fuerza `employeeId = session.user.employeeId` ignorando parámetros externos).
- Puede crear turnos vinculados a su propio `employeeId`.
- Puede eliminar sus propios turnos mientras la quincena esté `EN_CURSO` (duda abierta de política).
- No puede editar turnos mediante `PUT /api/work-logs/[id]` (solo `ADMIN`).
- Puede cambiar su contraseña validando la actual (mínimo 6 caracteres).
- Puede consultar su propio perfil (`GET /api/employees`) y su desprendible/exportación (`GET /api/export` solo sus datos).

### ADMIN

- Requiere contraseña y PIN adicional (`securityPin`; validación con bcrypt en `authorize()`).
- Puede consultar y administrar empleados (`/api/employees`, `/api/admin/employees/[id]`, importación masiva, plantilla).
- Puede aprobar usuarios pendientes (`/api/admin/approve-user`).
- Puede crear, editar (`PUT`) y eliminar turnos.
- Puede cerrar, reabrir y marcar como pagada una quincena (`/api/admin/close-period`, `/api/payroll-periods/[id]/pay`).
- Puede consultar consolidados y descargar exportaciones administrativas.
- En esta fase, registro/creación/edición solo permiten cargos `COACH` y `COACH_PRO` (`ASEADOR` y `ASESOR` quedan en mantenimiento).
- No existe rol `SUPER_ADMIN` en `frontend` (solo esbozado en `develop`, sin integrar).

## Matriz resumida

| Recurso / Acción | EMPLOYEE | ADMIN |
|---|---|---|
| Login | Sí (correo o cédula + contraseña) | Sí, con PIN adicional |
| Consultar turnos propios | Sí | Sí |
| Consultar turnos ajenos | No | Sí |
| Crear turno propio | Sí (reglas y período abierto) | Sí |
| Crear turno ajeno | No | Sí |
| Editar turno (`PUT`) | No | Sí (solo quincena abierta) |
| Eliminar turno propio abierto | Sí | Sí |
| Eliminar turno ajeno | No | Sí |
| Exportar turnos (`/api/export`) | Solo propios | Todos |
| Gestionar empleados | No (solo su perfil GET) | Sí |
| Importar empleados / plantilla | No | Sí |
| Aprobar usuario / ver pendientes | No | Sí |
| Cerrar / reabrir / pagar período | No | Sí |
| Consolidado y exportación quincenal | No | Sí |

Toda escritura/borrado rechaza con HTTP `403` turnos cuya fecha pertenezca a una quincena `CERRADA` o `PAGADA` (`isPeriodClosedForDate()` en `src/lib/payroll-period-utils.ts`). Una quincena `PAGADA` no puede reabrirse (devuelve `400`).

## Protección de páginas y proxy

`src/proxy.ts` (convención Next 16 en lugar de `middleware.ts`) protege páginas y rutas usando el token JWT de NextAuth (`withAuth`):

- Públicas: `/` (landing Nomiflex), `/login`, `/register`, `/registrar-gimnasio`, `/api/auth/*`, `/api/register`.
- `/registrar-gimnasio` llama al backend NestJS solo si existe `NEXT_PUBLIC_API_URL`. Se fija al compilar: quitarla exige volver a desplegar. **No definirla en producción** hasta que esta app filtre los datos por empresa, y no asignar PIN a esos administradores: verían la nómina de Action Fitness.
- Si hay sesión en `/`, `/login` o `/register`, redirige a `/admin` (ADMIN) o `/dashboard` (resto).
- `/admin` exige rol `ADMIN`; un `EMPLOYEE` se redirige a `/login?error=AccessDenied`.
- Las demás rutas protegidas exigen token válido.
- Rate limit en memoria (`Map`) por IP: 5 intentos/minuto en `POST` a `/api/auth*` y `/api/register` (responde `429` con `Retry-After`); no se comparte entre instancias serverless.

El proxy es una defensa de navegación; toda API sensible vuelve a validar sesión y rol en el Route Handler.

## Manejo de credenciales

- Contraseñas y PIN almacenados con `bcryptjs`.
- Sesiones con JWT firmado con `NEXTAUTH_SECRET`, `maxAge` 12 h. Cada 5 min (o al llamar `update()`) se releen rol, estado y `mustChangePassword`; una cuenta inactiva, pendiente o borrada pierde la sesión (desde 2026-12-18).
- Identificador con `@` busca por `email`; sin `@` busca `Employee.documentNumber` (vía `findFirst`, deuda E1.5).
- Cuentas `PENDING` (con mensaje "en revisión por la Gerencia"), `INACTIVE` y empleados con `isActive = false` quedan bloqueados.

- Reinicio por la gerencia: la cédula queda como contraseña temporal y `mustChangePassword = true`. Hasta cambiarla, `proxy.ts` redirige las páginas a `/cambiar-contrasena` y responde 403 a las API.
- Sin autoseed ni PIN por defecto: un ADMIN sin PIN no puede entrar.

No incluir contraseñas, PIN reales ni valores de conexión en documentación, issues o capturas.

## Riesgos confirmados en la revalidación actual

- ✅ *(Resuelto 2026-12-18)* 🔴 **SEC-01:** seed automático con credenciales demo (`admin123`, `empleado123`, PIN `2828`) y fallback del PIN a `2828`; posible ADMIN sembrado como `PENDING` e incapaz de iniciar sesión.
- 🟡 *(Parcial 2026-12-18: el reinicio obliga a cambiarla; la importación masiva no)* 🔴 **SEC-02:** importación masiva crea usuarios `ACTIVE` con contraseña igual a la cédula; `resetPassword` también usa la cédula.
- ✅ *(Resuelto 2026-12-18)* 🟠 **SEC-03:** JWT de 30 días sin revalidar estado/rol en la base de datos.
- 🟠 **SEC-04:** rate limit en memoria no compartido entre instancias y confianza en `x-forwarded-for`.
- 🟠 **SEC-05:** cierre/pago del período y bloqueo de turnos no están dentro de una misma transacción; hay lógica duplicada de pago.
- ✅ *(Resuelto 2026-12-18)* 🟠 **SEC-06:** PUT de turnos no replica el esquema y validaciones del POST.
- ✅ *(Resuelto 2026-12-18)* 🟢 **SEC-08:** `/api/locations` depende del proxy para autenticación; añadir defensa en profundidad dentro del handler.

## Riesgos heredados (requieren revalidación)

- **E1.1:** si `prisma.user.count() === 0`, `auth.ts` ejecuta `seedInitialUsers()` con credenciales demo (`admin123`/`empleado123`, PIN `2828`) y las cuentas nacen `PENDING`; si un `ADMIN` no tiene PIN se le asigna `"2828"`. Eliminar y exigir configuración segura.
- **C2/E1.2:** JWT de 30 días sin revalidar estado/rol contra la base; un usuario desactivado/degradado conserva acceso hasta 30 días.
- **C6/E1.3:** `PATCH /api/admin/employees/[id]` con `resetPassword` deja la contraseña igual a `documentNumber`; el fallback por `email contains documentNumber` puede afectar al usuario equivocado.
- **E1.4/I4/I5:** mensajes de login enumerables y rate limit en memoria por instancia.
- **E1.5:** `Employee.documentNumber` no único, default `"1000000000"`.
- **I9/E1.6:** datos personales reales en seed/auth; reemplazar por ficticios.
- **I10:** revisar/rotar `.env` real si hubo exposición.
- Sin aislamiento multitenant (una sola empresa para todos).
- Cobertura de auditoría parcial: cierres/reaperturas/pagos no llaman a `logAudit()` (E2.6).
- Sin política documentada de rotación de secretos ni retención de auditoría.
