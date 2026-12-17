# Estado actual — 2026-12-17

Rama `frontend`. Commits locales sin push desde `8ee3f74` (ver `git log origin/frontend..HEAD`).

## Hecho
- E0 completa; E2.0 (parámetros legales 2027), E2.7 (fecha en hora de Colombia).
- E4.4: componentes gigantes divididos (`components/payslip`, `payroll`, `worklog`), exportaciones con nombre.
- Accesibilidad: V2 (modales con `useModalA11y`), V3 (toasts con `aria-live`).
- 0 usos de `any` (`no-explicit-any` es error). Lint: 0 errores, 22 avisos de hooks. 113 tests. Build correcto.

## Pendiente (en orden)
1. **E2.2 — decisión del usuario:** unificar la liquidación. La tabla quincenal paga dos veces las horas ordinarias del salario fijo; el desprendible omite las horas extra. Recomendado: modelo del desprendible + sumar horas extra. Confirmar con asesor el dominical para salario fijo (1.90x completo o solo recargo 0.90).
2. Subir en la base los salarios del mínimo a $1.927.746 desde el 01-01-2027 (acción en la app, no código).
3. Push de los commits a `origin/frontend` (usar `git push origin frontend:frontend`; el upstream local apunta a `origin/main`).
4. Resto del roadmap: Etapa 1 (seguridad: autoseed y PIN por defecto, JWT sin revalidar), E2.3 (PUT de turnos igual al POST), E2.4–E2.6, Etapa 5 (multitenancy).

Detalle: `docs/baseline/2026-12-16-auditoria-baseline.md` y `docs/architecture/componentes.md`.
Estado de Trello frente al código: `docs/audits/2026-12-17-trello-vs-codigo.md`.
