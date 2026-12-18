# Integración frontend ↔ nuevo backend NestJS

Documento para coordinar con los responsables del frontend. **En esta fase no se modifica el frontend.**
Referencia de código actual: `origin/integration/frontend-to-develop` (2026-12-18).

## 1. Situación actual del frontend

- Usa **NextAuth 4** (Credentials + JWT en cookie de NextAuth): `signIn`, `useSession`, `getServerSession` en unos 8 archivos de páginas/componentes.
- Consume la API con `fetch` **relativo** a `/api/*` (mismo origen). 14 endpoints distintos, ~30 llamadas:
  `/api/work-logs` (+`/[id]`), `/api/admin/close-period`, `/api/locations`, `/api/employees`, `/api/admin/employees/[id]`,
  `/api/payroll-periods/[id]/pay`, `/api/admin/pending-users`, `/api/register`, `/api/auth/change-password`, `/api/ai/explain-payslip`,
  `/api/ai/audit-period`, `/api/admin/bulk-import-employees`, `/api/admin/approve-user`, más descargas de Excel.
- `src/proxy.ts` protege páginas por rol leyendo el token de NextAuth.
- Las respuestas tienen formas distintas por endpoint (arreglos crudos, `{ workLog, calculation }`, `{ error }`).
- Parte de la liquidación se calcula en el navegador (`payslip-calculations.ts`, `quincenal-calculations.ts`).

## 2. Cambios que deberán coordinarse

| Área | Hoy | Con el backend NestJS | Acción frontend |
|---|---|---|---|
| URL base | Relativa `/api/*` | Otro origen: `NEXT_PUBLIC_API_URL` + `/api/v1/*` | Cliente HTTP central |
| Login | `signIn('credentials')` de NextAuth contra la propia app | `POST /api/v1/auth/login` (correo/cédula + contraseña + PIN si aplica) | Ver opciones de §3 |
| Sesión | Cookie de NextAuth, 30 días, sin revocación | Access JWT corto (Bearer) + refresh rotado en cookie httpOnly | Renovar token en 401 (`POST /auth/refresh`) |
| Roles en UI | `session.user.role` (`ADMIN`/`EMPLOYEE`) | Claims `role` (`SUPER_ADMIN`/`ADMIN`/`EMPLOYEE`) + `companyId` | Nueva vista Super Admin; ocultar según rol |
| Protección de páginas | `src/proxy.ts` + token NextAuth | Validación real en el backend; el frontend solo redirige | Adaptar `proxy.ts` a la nueva sesión |
| Contrato | Formas mixtas | `{ success, data, error }` (+ `meta` en listas) | Adaptar lectura de respuestas |
| Errores | `{ error }` | `error` (string) en el sobre uniforme; 401/403/404/409/429 | Manejo uniforme de errores |
| Empresa | Fija (`CURRENT_TENANT`) | Datos de empresa desde la API (nombre, NIT, sedes) | Quitar valores fijos de PDF/Excel/UI |
| Registro | `/api/register` crea empleado `PENDING` | Registro de empresa (HU-01) + registro/invitación de usuarios (HU-04) | Nuevos formularios |
| Contraseña inicial | = cédula | Invitación o contraseña temporal + cambio obligatorio | Pantalla de activación/cambio |
| Cálculos | Parte en el navegador | Fuente única en servidor (tras decisión E2.2) | Mostrar lo que devuelve la API; snapshots cambiarán |
| Archivos | Descarga desde la misma app | Descarga desde el backend (Bearer) | `fetch` + blob o URL firmada |

## 3. Opciones de autenticación (decisión pendiente)

**A. Cliente propio (sin NextAuth).** Access token en memoria, refresh en cookie httpOnly emitida por el backend.
Requiere CORS con `credentials: true` y origen exacto, y cookie `SameSite=None; Secure` si los dominios son distintos (entonces se necesita protección CSRF en `/auth/refresh`: verificación de `Origin`). Es el cambio más grande en el frontend, pero el más limpio.

**B. NextAuth como BFF.** El frontend conserva NextAuth: su provider Credentials llama a `POST /api/v1/auth/login` y guarda los tokens del backend en el JWT de NextAuth; las llamadas a datos se hacen desde el servidor de Next o reenviando el access token. Es el cambio más pequeño en las páginas; añade un salto y hay que gestionar la renovación dentro de los callbacks de NextAuth.

Recomendación técnica: decidir junto con el equipo de frontend antes de HU-2.2. El backend expone los mismos endpoints en ambos casos.

## 4. Infraestructura y variables

- Backend: `DATABASE_URL`, `DIRECT_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_TTL`, `REFRESH_TTL`, `CORS_ORIGINS`, `BCRYPT_COST`, `THROTTLE_*`, `AI_*` (nombres propuestos; se fijan en HU-00).
- Frontend: `NEXT_PUBLIC_API_URL`; `NEXTAUTH_*` solo si se elige la opción B.
- CORS: lista blanca explícita por entorno (local, preview, producción). Nunca `*` con credenciales.
- Despliegue coordinado: el backend debe estar desplegado y con datos migrados antes de cambiar el frontend; convivencia temporal posible porque la app Next actual sigue intacta.

## 5. Transición sugerida

1. Backend nuevo desplegado en paralelo (la app actual sigue funcionando).
2. Frontend migra por módulos detrás de un cliente HTTP único (auth → sedes/empleados → turnos → cierre → reportes).
3. Retirar los Route Handlers de Next cuando todos los consumos estén migrados (decisión del equipo).
