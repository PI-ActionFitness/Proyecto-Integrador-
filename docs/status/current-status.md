# Estado actual del repositorio

**Fecha de verificación:** 2026-12-17  
**Repositorio:** `PI-ActionFitness/Proyecto-Integrador-`  
**Alcance:** referencias remotas de GitHub. No se ejecutaron pruebas ni se inspeccionó un checkout local.

## Referencias remotas verificadas

| Rama | HEAD |
|---|---|
| `main` | `10d965f177bd` |
| `Backend` | `10d965f177bd` |
| `develop` | `dd24524de066` |
| `frontend` | `7ee22d738c54` |
| `feature/docs` | `2bfeec575087` |
| `feature/current-status` | `96cf232b9fe2` |
| `feature/locations-management` | `a0025728a2d3` |
| `docs/restructure` | Rama documental activa; HEAD verificable en el PR #1. |

## Divergencia documental y frontend

Comparación remota `feature/docs...frontend`:

- Estado: `diverged`.
- `frontend` tiene 21 commits que no están en `feature/docs`.
- `feature/docs` tiene 1 commit que no está en `frontend`.
- Punto común: `7e8ed189da13`.

Esto confirma que las ramas no son intercambiables ni deben fusionarse a ciegas. La reorganización documental parte de `feature/docs` y toma `frontend` como referencia de implementación, sin incorporar automáticamente cambios de código.

## Advertencias sobre documentos heredados

- El cerebro heredado declara haber sido verificado en `frontend @ 53fb943`, pero el HEAD remoto consultado ahora es `7ee22d7`. Sus métricas y afirmaciones de implementación requieren revalidación contra el commit actual.
- `docs/ESTADO-ACTUAL.md` heredado indica commits locales sin push. Esa afirmación no describe necesariamente el estado remoto actual; no se debe trasladar como hecho vigente.
- Las auditorías fechadas deben conservar su fecha y commit auditado. No actualizar su fecha para hacerlas parecer recientes.
- La rama `feature/current-status` es un checkpoint histórico y queda fuera del alcance de integración.
- Este documento no afirma que typecheck, lint, tests o build se hayan ejecutado en esta sesión.

## Siguiente validación técnica

Antes de consolidar especificaciones vigentes, revisar en el HEAD actual de `frontend`:

1. `package.json`, lockfile y configuración de TypeScript.
2. `prisma/schema.prisma` y migraciones.
3. `src/app/globals.css` y componentes reales.
4. Route handlers y reglas de autorización.
5. Suite de pruebas y CI, sin atribuir resultados no ejecutados.

## Política de integración

La rama documental debe integrarse primero mediante PR revisable. La estabilización de `frontend` hacia `develop` es un flujo independiente y requiere su propia comparación, resolución de conflictos y validación.


## Verificación de código realizada durante esta reorganización

**Referencia inspeccionada:** `frontend @ 7ee22d738c54`. Se leyeron `package.json`, `prisma/schema.prisma`, `src/lib/tenant.ts`, `src/proxy.ts` y `src/app/globals.css` desde GitHub. Esto fue una inspección estática de esos archivos, no una ejecución local.

### Hechos confirmados

- El proyecto declara Next.js `^16.5.1`, React/React DOM `^19.3.1`, TypeScript `^6.0.2`, Prisma `^7.10.1`, NextAuth `^4.24.15`, Tailwind CSS `^4.3.5` y Zod `^4.6.7` en `package.json`. Son rangos declarados, no versiones exactas resueltas por lockfile.
- Prisma usa PostgreSQL. El esquema contiene `User`, `Location`, `Employee`, `WorkLog`, `PayrollPeriod` y `AuditLog`; no contiene modelos `Company`, `Organization` ni `Membership`.
- `src/lib/tenant.ts` solo define `PLATFORM_NAME` (Nomiflex); la app no muestra el nombre de ningún gimnasio hasta tener `Organization`.
- `src/proxy.ts` usa NextAuth middleware, aplica rate limit en memoria a POST de registro/autenticación y protege rutas según sesión/rol. El rate limit en memoria debe evaluarse para despliegues con múltiples instancias.
- `src/app/globals.css` contiene tokens CSS para tema claro/oscuro y un mapeo semántico Tailwind mediante `@theme inline`. La identidad declarada usa azul `#1263aa`, ámbar `#F59E0B`, marrón `#302b27` y verdes para valores monetarios.
- La base de documentación antigua describía Nomiflex como SaaS multitenant objetivo, pero la implementación inspeccionada sigue siendo single-tenant.

### Límites de esta verificación

No se leyeron todos los route handlers ni todos los archivos de pruebas. No se ejecutaron `npm test`, `npm run lint`, `npm run typecheck` ni `npm run build`. Las métricas heredadas de 113 tests y lint/typecheck deben tratarse como históricas hasta una nueva ejecución.


## Pull Request documental

- PR [#1 — Reorganización de documentación](https://github.com/PI-ActionFitness/Proyecto-Integrador-/pull/1), abierto en borrador contra `feature/docs`.
- Comparación remota: 56 commits por delante, 0 por detrás; 38 archivos añadidos, 0 modificados/eliminados en el diff.
- GitHub reporta estado de merge `clean`; no se ha ejecutado el merge.

## Revisión API y seguridad

**Referencia inspeccionada:** `frontend @ 7ee22d738c54f893a917084c4e34b5bd20808ca1` (2026-12-17). Se inspeccionaron los 17 Route Handlers y archivos de autenticación/proxy. Es revisión estática; no se ejecutaron pruebas dinámicas.

Hallazgos priorizados registrados en [auditoría API y seguridad](../audits/backend/2026-12-17-api-security-review.md):

- 🔴 Seed automático con credenciales demo conocidas y fallback de PIN `2828`; el ADMIN sembrado no fija estado `ACTIVE` y el login bloquea `PENDING`.
- 🔴 Importación masiva y reset administrativo usan la cédula como contraseña.
- 🟠 JWT no revalida estado/rol durante la sesión de hasta 30 días.
- 🟠 Rate limit en memoria no compartido entre instancias.
- 🟠 Cierre/pago y bloqueo de turnos no están en una transacción común.
- 🟠 PUT de turnos no replica todas las validaciones del POST.
- 🟢 `GET /api/locations` depende del proxy para autenticación, sin comprobación dentro del handler.

No se modificó código de aplicación ni se ejecutaron tests/lint/typecheck/build.

## Actualización 2026-12-18 — verificación local

**Referencia:** `frontend @ 11b1782` (local; 42 commits por delante de `origin/frontend`, push pendiente desde la terminal del equipo).
**Ejecutado en esta sesión:** `npx tsc --noEmit` (0 errores), `npx eslint .` (0 errores, 22 avisos), `npx vitest run` (214 tests en 31 archivos), `next build` (correcto). Pruebas de punta a punta contra PostgreSQL en Docker con `curl` y navegador.

### Integrado en `frontend`

- `feature/locations-management` y, con ella, `develop`, `ai-integration-po`, `admin-shift-status-view` y `employee-dashboard-ux` (fast-forward; no se borró ninguna rama). Queda fuera `feature/login-super-admin-ui`.
- Migraciones versionadas: `1_locations_and_ai_cache` (marcada como aplicada: la base real ya la tenía por `db push`), `2_worklog_extra_day` y `3_user_must_change_password` (aplicadas en la base real; `migrate diff` sin diferencias).

### Resuelto

- **E2.2 / C3 — liquidación única** en `src/lib/payroll`. Tabla quincenal, desprendible, PDF, Excel multihoja, explicación IA y tarjeta "Nómina estimada" usan el mismo cálculo. Verificado a mano y de punta a punta: neto del coach en la Q2 de diciembre 2026 = $1.205.341 en Excel, tabla y desprendible.
- **E2.3 / C4 / SEC-06:** el PUT de turnos aplica las mismas reglas que el POST (`src/lib/worklog-rules.ts`).
- **E1.1 / C1 / SEC-01:** sin autoseed ni PIN por defecto.
- **E1.2 / C2 / SEC-03:** sesión de 12 h revalidada contra la base cada 5 min.
- **E1.3 / C6:** reinicio con la cédula como contraseña temporal y cambio obligatorio (`/cambiar-contrasena`).
- **HU-3.2:** `/admin/locations` integrada en el marco de la app; `GET /api/locations` valida sesión en el handler (SEC-08).
- **Salarios:** los dos empleados bajo el mínimo 2026 subieron a $1.750.905 (auditado, `prisma/adjust-salaries.ts`).

### Pendiente

- Push de `frontend`.
- 1 de enero de 2027: incremento anual de salarios (`npm run db:adjust-salaries -- --mode=annual --year=2027 --apply`).
- SEC-02 parcial: la importación masiva aún crea usuarios con la cédula como contraseña **sin** marcar el cambio obligatorio.
- SEC-04 (rate limit compartido), SEC-05 (cierre transaccional), E1.4–E1.6, E2.5 (foto de la liquidación al cerrar) y el ADR de multitenancy (E5.1; hoy `companyId = "default"` en todas las sesiones).
