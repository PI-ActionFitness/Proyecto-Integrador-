# Estado actual — 2026-12-18

Rama `frontend` (incluye `integration/locations-to-frontend`, que se conserva). Commits solo en local, sin push.

## Hecho
- E0 completa salvo E0.1 (en curso) y E0.5. Hechas E2.0 (parámetros legales 2027) y E2.7 (fecha en hora de Colombia).
- E4.4: componentes gigantes divididos (`components/payslip`, `payroll`, `worklog`), exportaciones con nombre.
- Accesibilidad: V2 (modales con `useModalA11y`), V3 (toasts con `aria-live`).
- **2026-12-18: integración de ramas (E0.1, parcial).**
  - Se fusionó `origin/feature/locations-management`, que ya incluía `develop`, `ai-integration-po`, `admin-shift-status-view` y `employee-dashboard-ux`.
  - Entran HU-3.1/HU-3.2 (sedes), HU-09/HU-11 (IA, con proveedor simulado si no hay claves), el panel de turnos por empleado y el dashboard de empleado.
  - Migración `1_locations_and_ai_cache`. La base real ya tenía esos cambios por `db push`: se marcó como aplicada con `migrate resolve`, sin tocar tablas ni datos.
  - HU-3.2: `/admin/locations` rehecha dentro de `AppShell`, con utilidades semánticas y diálogos accesibles. Nueva entrada "Sedes" en la barra lateral.
  - Verificado: typecheck sin errores, lint 0 errores (25 avisos), 161 tests, build correcto. CRUD de sedes probado en el navegador contra Postgres en Docker (claro, oscuro, 390 y 1440 px).

- **2026-12-18: depuración posterior.**
  - E2.3 / C4: el PUT de turnos aplica las mismas reglas y el mismo cálculo que el POST (`src/lib/worklog-rules.ts`). Antes no validaba solapes, horas extra, turno partido ni coach PM en fin de semana, y no pagaba el recargo del día siguiente.
  - Los errores de Zod 4 devuelven el mensaje legible en vez del JSON del error.
  - Al eliminar una sede, el foco va a "Nueva sede" (`useModalA11y` con `fallbackFocusRef`).
  - Código integrado alineado con el sistema visual: tonos reasignados, sin emojis en la IA y exportaciones con nombre.
  - Revisados los 25 avisos de lint: ninguno esconde un fallo funcional. Queda una carrera menor en `EmployeeProfile360Modal` (sin cancelar peticiones al cambiar de empleado).
  - Verificado: 171 tests, typecheck, lint 0 errores, build.

- **2026-12-18 (tarde): fórmulas, salarios y contraseñas.**
  - E2.2: una sola liquidación (`src/lib/payroll`) para tabla, desprendible, PDF, Excel, IA y tarjeta "Nómina estimada". Selector "Día extra" por turno. Horas extra desde la 8.ª hora del turno.
  - Alta de empleado: salario por defecto = mínimo legal del año en curso, editable.
  - Salarios: los 2 bajo el mínimo 2026 subieron a $1.750.905 en la base real (auditado). Script `npm run db:adjust-salaries`.
  - E1.3: contraseña temporal = cédula con cambio obligatorio al entrar (`/cambiar-contrasena`).
  - Verificado: 214 tests, build, y de punta a punta contra Docker. Migraciones 2 y 3 aplicadas en Supabase (sin drift).

- **2026-12-18 (noche): HU-13, resumen único del dashboard** (rama `feature/hu13-dashboard`).
  - `src/lib/dashboard/summary.ts` es la única fuente de tarjetas, serie por sede y serie diaria, sobre el motor de nómina. `/api/admin/consolidated` valida año, mes y periodo con Zod (400 si son inválidos) y calcula horas con `computePeriodSupplements`.
  - Errores de API o red se muestran con `role="alert"` y "Reintentar" en la tabla y en las gráficas; las tarjetas muestran "—" si hay error o los datos son de otros filtros; un periodo sin turnos muestra "No hay turnos en este periodo". Se quitaron "Plaza Campestre", "Sede Viva" y los días de ejemplo fijos.
  - Reglas en `docs/engineering/decisions.md` §18 (básico por sede de contrato, festivas sin extras, "Sin sede").
  - Verificado: 245 tests (36 archivos), `tsc` sin errores, lint 0 errores (23 avisos), build correcto. Prueba de punta a punta (2026-12-18, Postgres local en Docker, datos de prueba):
    - Q2 diciembre, todas las sedes: nómina estimada 1.762.164 = básico 1.675.453 (empleado inactivo excluido) + suplementario 86.711; coincide con el cálculo a mano (valor hora coach 8.337,64; 2 h extra diurna 20.844; 2 h nocturnas 5.836; 8 h dominicales al 90 % 60.031).
    - Filtro Plaza Campestre: básico 0 (empleado visitante y empleado inactivo), suplementario 5.836.
    - Turno sin sede agrupado como "Sin sede"; horas del Excel (2 extra, 8 festivas, 2 nocturnas) iguales a las del dashboard; básico y suplementario del coach en "Nómina quincenal" iguales a la tarjeta.
    - Error de base de datos: aviso con "Reintentar"; al reintentar se recuperan los datos.
  - Hallazgo abierto: (b) "Nómina quincenal" sigue sumando el básico de empleados inactivos (2.550.906 vs. 1.675.453 de la tarjeta), comportamiento previo a HU-13. Corregidos en la revisión final: (a) tarjetas con filtros de otra consulta y (c) mensaje en inglés del 400 de `year=abc`.

## Pendiente (en orden)
1. **1 de enero de 2027:** `npm run db:adjust-salaries -- --mode=annual --year=2027` (simular) y luego con `--apply`. Sube el mínimo a $1.927.746 y el COACH_PRO de $2.200.000 a $2.422.199. Está bloqueado antes de esa fecha y no se puede aplicar dos veces.
2. Push desde la terminal del usuario: `git push origin frontend:frontend` (diseño y plan de HU-13) y `git push -u origin feature/hu13-dashboard` (implementación); luego fusionar la rama en `frontend` (merge local o Pull Request).
3. Confirmar con el asesor laboral: auxilio de movilidad para todos ($119.278/quincena), recargos sumados en horas extra festivas, y si "completar turno" y "monta" son salariales.
4. 🔴 `companyId = "default"`: ADR de multitenancy (E5.1) antes de HU-01/HU-2.2.
5. E1.4 (mensajes de login genéricos, límite de intentos persistente), E1.5 (cédula única), E1.6 (seed sin datos reales).
6. E2.5: guardar la liquidación al cerrar la quincena; los montos de turnos individuales que se muestran en otras vistas siguen siendo el valor bruto.
7. Emojis previos en `PeriodStatusBanner`, `PayrollPeriodControlBar`, `BulkEmployeeUploadModal` y `register` (Etapa 4).
8. HU-13.1 (filtros del dashboard en la URL), HU-13.2 (selector de periodo único con "Nómina quincenal") y quitar los indicadores decorativos de `ExecutiveAnalyticsDashboard` ("+3.4%", "100% Planta", "CST 2026", "Supervisado").
9. 🔴 HU-13.3: "Nómina quincenal" suma el básico de empleados inactivos; definir la regla con el asesor laboral (proporcional a días activos o no liquidar).
10. HU-13.4: Perfil 360 (`/api/admin/employees/[id]`) con el motor de nómina.

Detalle: `docs/baseline/2026-12-16-auditoria-baseline.md` y `docs/architecture/componentes.md`.
Trello: sincronizado el 2026-12-18 (`docs/audits/frontend/2026-12-18-trello-sync.md`; HU-13 en `docs/audits/frontend/2026-12-18-hu13-ejecucion-subagentes.md`).
