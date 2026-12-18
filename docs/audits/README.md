# Auditorías

Las auditorías son registros fechados de una revisión concreta. Cada una debe indicar alcance, rama, commit, método, hallazgos y limitaciones.

## Organización prevista

- `baseline/`: auditorías de referencia técnica.
- `frontend/`: auditorías de UI, accesibilidad y contraste con el tablero.
- `backend/`: revisiones estáticas de API, autorización y seguridad.

No editar una auditoría antigua para hacerla coincidir con el estado actual. Crear una nueva revisión cuando cambie el código o el alcance.

## Registro

- 2026-12-18 — [Sincronización Trello ↔ código](./frontend/2026-12-18-trello-sync.md): estado por tarjeta tras E2.2, E2.3 y E1.1–E1.3.
- 2026-12-18 — [HU-13: ejecución con subagentes, verificación y Trello](./frontend/2026-12-18-hu13-ejecucion-subagentes.md): costo y eficacia del método, prueba E2E y tarjetas nuevas.
