# Sistema de seguimiento del equipo backend

Permite que **Santiago Otalora** y **Yesid Palacio** cierren Claude Code y retomen sin perder contexto, con trazabilidad individual y general.
Lo ejecuta la **sesión principal de Claude Code (orquestador)**; los agentes de `.claude/agents/` lo respetan.

## 1. Archivos

| Archivo | Contenido | Quién lo actualiza |
|---|---|---|
| `team-progress.md` | Estado general: tabla única de HU (estado Trello, responsable, fase del flujo), trabajo sin integrar, inconsistencias | Orquestador |
| `santiago-progress.md` | Historial individual de Santiago | Orquestador / agentes, solo en sesiones de Santiago |
| `yesid-progress.md` | Historial individual de Yesid | Orquestador / agentes, solo en sesiones de Yesid |
| `history-log.md` | Registro cronológico de actividad (más reciente arriba), siempre con el integrante | Todos (solo añadir) |
| `session-start.md` | Protocolo corto que el hook `SessionStart` inyecta al abrir Claude Code | Arquitecto |
| `../hu/<HU>.md` | Expediente técnico de la HU (análisis, diseño, implementación, revisiones) | Según `../hu/README.md` |
| `../../memory.md` | Decisiones técnicas, pendientes, bugs y registro de cambios de código | Según `../../AGENTS.md` §0 |
| `../../memory2.md` | Reporte diario de uso de IA por integrante (plantilla del equipo, 7 secciones), más reciente arriba | Orquestador al final de cada sesión |

Regla de oro: **cada integrante solo escribe en su propio archivo de progreso.** El del compañero se lee, nunca se edita.

## 2. Protocolo de inicio de sesión

0. **Activación (decisión de Santiago, 2026-12-18):** el protocolo solo se aplica cuando el usuario dice explícitamente que es del backend ("soy del backend"). Si no lo dice, Claude actúa con normalidad y no pregunta quién es: el equipo de frontend no pasa por este procedimiento.
1. Tras la activación, preguntar exactamente: **"¿Quién va a trabajar en el backend hoy? 1. Santiago Otalora. 2. Yesid."** No hacer nada más hasta tener respuesta.
   (`git config user.name` puede servir de pista, nunca de sustituto de la respuesta.)
2. **Pull obligatorio antes de trabajar** (regla de Santiago, 2026-12-18), justo después de identificar al integrante:
   - `git branch --show-current` (debe ser `feature/multi-tenant`; si no, avisar y no cambiar de rama sin confirmación) y `git status`.
   - `git pull --ff-only origin feature/multi-tenant`. Solo avance rápido: nunca merge ni rebase automáticos.
   - Si hay cambios locales sin commit que el pull sobrescribiría, si las ramas divergieron o si hay conflicto: **detenerse**, explicar la situación y preguntar. No usar `stash`, `reset` ni `--force` por iniciativa propia.
   - Si la rama aún no existe en el remoto, decirlo y continuar en local.
   - Después: `git log --oneline -15 --format='%h %an %s'` para ver lo que trajo el pull (trabajo del compañero).
   - Trello (lectura): lista actual de las tarjetas de backend.
3. Leer `team-progress.md`, el archivo de progreso del integrante y las últimas entradas de `history-log.md`.
4. Contrastar registros con Git y Trello. **Si no coinciden, informar la inconsistencia** antes de seguir (p. ej. el archivo dice "en implementación" pero no hay commits ni cambios).
5. Presentar: bienvenida, su historia actual y estado real, avances registrados, pendientes y próximo paso; luego el resumen general del equipo (incluido lo del compañero, sin inventar avances ni porcentajes).
6. Preguntar si continúa su historia o quiere otra. **Nunca asignar automáticamente.**
7. Añadir entrada en `history-log.md` ("inicio de sesión") y actualizar "Última sesión" en su archivo.

## 3. Selección o inicio de una historia

1. Consultar la tarjeta en Trello (descripción, checklist, criterios, lista actual, miembros, actividad reciente).
2. Comprobar en `team-progress.md` que no la está trabajando el otro integrante y que no está en Review/Done.
   Si la tiene el otro integrante: **no reasignar**; informar y pedir instrucciones.
3. Verificar dependencias (`team-progress.md` §Dependencias). Si una dependencia no está en Done, advertirlo y pedir confirmación.
4. Registrar en `team-progress.md` el responsable y la fecha de inicio; crear la sección de la HU en el archivo de progreso del integrante; crear el expediente `../hu/<HU>.md` si no existe.
5. Mover la tarjeta en Trello según §4.
6. Iniciar el flujo multiagente (`../hu/README.md`): analista → aprobación → arquitecto → aprobación → implementador → revisor → correcciones.

## 4. Estados en Trello (nombres reales de las listas)

Listas del tablero: `Product Backlog`, `Sprint Backlog`, `To Do`, `In Progress`, `Review`, `Done`.

| Evento | Movimiento |
|---|---|
| El integrante decide comenzar la HU | Desde `Sprint Backlog`, `Product Backlog` o `To Do` → **directo a** `In Progress` (decisión 2026-12-18) |
| El implementador termina y empieza la revisión | `In Progress` → `Review` (decisión 2026-12-18) |
| Cumple condiciones de Done (§5) | `Review` → `Done`, **solo con confirmación explícita del integrante** |

**Cuenta de Trello:** cada integrante escribe en Trello solo con **su propia cuenta** conectada al MCP. Al iniciar sesión se verifica con `trelloReadMember get_me`; si la cuenta no coincide con el integrante identificado, Trello queda en **solo lectura** y se avisa.

Reglas: solo se mueve la tarjeta de la HU en curso; nunca se cambian descripción, criterios, checklist, miembros ni etiquetas; nunca otras tarjetas.
Cada movimiento se verifica leyendo la tarjeta después y se registra en `history-log.md`. Si el MCP de Trello no está disponible o falla, se dice y no se simula.

## 5. Condiciones para Done

- Todos los criterios de aceptación del análisis cumplidos con evidencia.
- Implementación terminada según el diseño aprobado.
- `test`, `test:int` (si aplica), `lint` y `build` en verde en la última ejecución registrada.
- Revisión del `backend-revisor` en **APROBADO** sin hallazgos bloqueantes.
- Sin pendientes importantes abiertos en el expediente ni en el archivo de progreso.
- Cambios commiteados (y, si el equipo lo acordó, publicados) en `feature/multi-tenant`.

## 6. Git compartido

- **Al empezar:** pull (`git pull --ff-only`) tras identificar al integrante, ver §2 paso 2. Nada se modifica antes del pull.
- **Al terminar** (fin de sesión o de una tarea completa): commit con Conventional Commits y la HU, y **push** a `origin feature/multi-tenant`, confirmando con el integrante antes de publicar. Antes del push, otro `git pull --ff-only` por si el compañero publicó mientras tanto; si diverge, detenerse y preguntar.
- Antes de modificar archivos: rama actual, `git status`, cambios sin commit de la sesión anterior, commits remotos del compañero.
- Si hay cambios locales que no son del integrante actual o de su HU: detenerse y preguntar.
- Si ambos tienen trabajo sin integrar en archivos comunes (`backend/prisma/schema.prisma`, `app.module.ts`, `common/`, `package.json`, `backend/AGENTS.md`): advertir del riesgo de conflicto antes de seguir.
- Prohibido: `reset --hard`, `push --force`, borrar commits o ramas, merges o rebases automáticos.
- Commits con Conventional Commits y la HU: `feat(HU-01): ...`. El autor es la identidad git del integrante; el archivo de progreso indica qué commits son suyos.
- El historial de Git no sustituye al de historias, ni al revés.
- **Para que el otro integrante vea el seguimiento, los archivos deben estar commiteados y publicados** en `origin/feature/multi-tenant` (push al terminar, con confirmación del integrante).

## 7. Consultar el trabajo del compañero

Fuentes, en este orden: `team-progress.md`, el archivo de progreso del compañero (solo lectura), `history-log.md`, `git log --author`, Trello.
Se informa solo lo registrado o verificable. Si algo del compañero no está publicado en el remoto, no se puede ver: se dice así.
