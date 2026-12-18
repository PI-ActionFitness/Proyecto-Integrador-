# Documentación del proyecto

Documentación técnica y funcional de Nomiflex, producto de Action Fitness.

## Propósito

Este directorio será la fuente canónica de documentación del repositorio. Su estructura separa producto, arquitectura, ingeniería, operación, calidad, estado del proyecto, auditorías y material histórico.

## Estado de la reorganización

La documentación existente se encuentra temporalmente distribuida entre:

- `nomiflex-docs /nomiflex-cerebro-docs/`: documentación funcional y técnica histórica.
- `docs/`: auditorías, baseline, arquitectura de componentes y estado de frontend.

La migración se realizará por etapas. Los documentos originales se conservarán hasta que su contenido haya sido trasladado, contrastado y sus referencias actualizadas. No eliminar ni renombrar fuentes durante una migración parcial.

## Índice

| Área | Responsabilidad |
|---|---|
| [Producto](./product/README.md) | Visión, requisitos, reglas de negocio y backlog. |
| [Arquitectura](./architecture/README.md) | Arquitectura del sistema, datos, API y componentes. |
| [Ingeniería](./engineering/README.md) | Stack, convenciones, decisiones y deuda técnica. |
| [Operaciones](./operations/README.md) | Instalación, despliegue y seguridad. |
| [Calidad](./quality/README.md) | Estrategia y criterios de pruebas. |
| [Estado](./status/README.md) | Estado verificable, índice de conocimiento y preguntas abiertas. |
| [Auditorías](./audits/README.md) | Evidencias y revisiones fechadas. |
| [Diseño](./design/README.md) | Sistema visual, decisiones de UX y recursos. |
| [Archivo](./archive/README.md) | Material histórico que no debe usarse como especificación vigente. |

## Reglas de mantenimiento

1. El código de la rama y commit auditados prevalece sobre la documentación.
2. Toda afirmación de estado debe indicar rama, commit y fecha de verificación.
3. Separar explícitamente lo implementado, lo parcial y lo planificado.
4. Las auditorías son evidencias fechadas; no se convierten automáticamente en requisitos.
5. No copiar métricas de una auditoría antigua como si se hubieran vuelto a ejecutar.
6. Las decisiones de negocio o legales pendientes deben quedar identificadas como pendientes de validación.
7. Los cambios estructurales se realizan en una rama documental y se integran mediante Pull Request.

## Fuentes heredadas

Durante la migración, consultar [el índice de conocimiento](./status/knowledge-index.md) para localizar los documentos originales y su destino previsto.
