# Estado actual — 2026-12-18

Rama de trabajo: `integration/locations-to-frontend` (creada desde `frontend` @ `8d35909`). Commits solo en local, sin push.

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

## Pendiente (en orden)
1. **Revisar y fusionar** `integration/locations-to-frontend` en `frontend`. Avisar a Milton Escamilla: su rama quedó absorbida.
2. **E2.2 — decisión del usuario:** unificar la liquidación. La tabla quincenal paga dos veces las horas ordinarias del salario fijo y el desprendible omite las horas extra.
3. Subir en la base los salarios del mínimo a $1.927.746 desde el 01-01-2027 (acción en la app).
4. Push (usar `git push origin <rama>:<rama>`: el upstream local de `frontend` apunta a `origin/main`).
5. 🔴 `companyId = "default"` en toda sesión: el aislamiento entre empresas de las rutas de sedes e IA no es real. Requiere ADR de multitenancy (E5.1) antes de HU-01/HU-2.2.
6. Integrar `feature/login-super-admin-ui` (2 commits, solo interfaz), que depende de HU-2.2.
7. Restos de estilo del código integrado:
   - emojis en botones de IA ("🧠", "🤖");
   - `indigo-*` fuera de la paleta en `PaySlipFooter`;
   - `PayrollAiAuditPanel` con `export default`.
8. Resto del roadmap: Etapa 1 (seguridad), E2.3 (PUT de turnos), E2.4–E2.6, Etapa 5.

Detalle: `docs/baseline/2026-12-16-auditoria-baseline.md` y `docs/architecture/componentes.md`.
Estado de Trello frente al código: `docs/audits/2026-12-17-trello-vs-codigo.md` (anterior a esta integración).
