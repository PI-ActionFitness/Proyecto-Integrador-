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
| `docs/restructure` | `b977068bf9be` |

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
- `src/lib/tenant.ts` define `CURRENT_TENANT` estáticamente como Action Fitness, Barranquilla.
- `src/proxy.ts` usa NextAuth middleware, aplica rate limit en memoria a POST de registro/autenticación y protege rutas según sesión/rol. El rate limit en memoria debe evaluarse para despliegues con múltiples instancias.
- `src/app/globals.css` contiene tokens CSS para tema claro/oscuro y un mapeo semántico Tailwind mediante `@theme inline`. La identidad declarada usa azul `#1263aa`, ámbar `#F59E0B`, marrón `#302b27` y verdes para valores monetarios.
- La base de documentación antigua describía Nomiflex como SaaS multitenant objetivo, pero la implementación inspeccionada sigue siendo single-tenant.

### Límites de esta verificación

No se leyeron todos los route handlers ni todos los archivos de pruebas. No se ejecutaron `npm test`, `npm run lint`, `npm run typecheck` ni `npm run build`. Las métricas heredadas de 113 tests y lint/typecheck deben tratarse como históricas hasta una nueva ejecución.


## Pull Request documental

- PR [#1 — Reorganización de documentación](https://github.com/PI-ActionFitness/Proyecto-Integrador-/pull/1), abierto en borrador contra `feature/docs`.
- HEAD de `docs/restructure`: `b977068bf9be0aecde427efc24720d3e1c68ce1d`.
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
