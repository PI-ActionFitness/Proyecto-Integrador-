# Expedientes de historias de usuario (backend)

Cada HU del backend tiene un archivo `backend/docs/hu/<HU>.md` (p. ej. `HU-01.md`, `HU-2.2.md`). Es el **contexto compartido** entre los cuatro agentes.
Cada sección tiene un único dueño y se escribe en orden, así dos agentes nunca editan lo mismo a la vez.

| Sección | Dueño | Quién la escribe en disco |
|---|---|---|
| Estado y aprobaciones | Responsable del backend | Orquestador (sesión principal) |
| 1. Análisis | `backend-analista` (solo lectura) | Orquestador, con la respuesta del analista |
| 2. Diseño técnico | `backend-arquitecto` | El arquitecto |
| 3. Implementación | `backend-implementador` | El implementador |
| 4. Revisión n | `backend-revisor` (solo lectura) | Orquestador, con la respuesta del revisor (se añade, no se reemplaza) |

## Plantilla

```md
# <HU> — <título>

## Estado
- Trello: <URL> · Lista: <lista>
- Análisis: pendiente | aprobado (AAAA-MM-DD)
- Diseño técnico: pendiente | aprobado (AAAA-MM-DD)
- Implementación: pendiente | en curso | terminada
- Revisión: pendiente | cambios necesarios (n) | aprobado
- Bloqueada por: <HU/decisión | nada>

## 1. Análisis
## 2. Diseño técnico
## 3. Implementación
## 4. Revisión 1
```

## Flujo

1. Analista → §1. 2. **Aprobación del responsable.** 3. Arquitecto → §2. 4. **Aprobación del responsable.**
5. Implementador → código + §3. 6. Revisor → §4. 7. Si hay "CAMBIOS NECESARIOS", vuelve al paso 5 solo con esos hallazgos.
8. APROBADO → el responsable decide commit/PR.
