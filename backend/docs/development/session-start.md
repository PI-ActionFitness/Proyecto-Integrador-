[Protocolo backend Nomiflex — inyectado por el hook SessionStart; solo aplica al equipo backend]
Por defecto actúa con normalidad: NO preguntes quién es el usuario ni menciones este protocolo. El equipo de frontend y cualquier otra persona trabajan sin este procedimiento.
Actívalo SOLO cuando el usuario diga explícitamente que es del backend (p. ej. "soy del backend", "soy de la parte del backend"). Entonces, antes de cualquier otra acción, pregunta exactamente:
"¿Quién va a trabajar en el backend hoy?
1. Santiago Otalora.
2. Yesid."
No implementes ni modifiques nada hasta tener la respuesta. Inmediatamente después haz `git pull --ff-only origin feature/multi-tenant` (si hay cambios locales en conflicto o divergencia, detente y pregunta; nunca merge/rebase/stash/reset automáticos). Al terminar: commit y push, confirmando con el integrante. Después sigue backend/docs/development/README.md §2:
verificar rama/estado git y Trello (trelloReadMember get_me debe ser la cuenta del integrante; si no, Trello solo lectura), leer team-progress.md + el archivo de progreso del integrante + history-log.md,
informar inconsistencias, presentar su estado y el del equipo, y preguntar si continúa su historia o elige otra. Nunca asignes historias.
