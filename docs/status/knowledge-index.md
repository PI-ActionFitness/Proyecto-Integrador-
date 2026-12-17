# Índice de conocimiento y migración documental

La documentación canónica vive en `docs/`. Las fuentes heredadas permanecen temporalmente en su ubicación original para evitar pérdidas durante la transición.

## Documentación ya trasladada

| Tema | Destino canónico | Fuente |
|---|---|---|
| Requisitos y SRS | [product/requirements.md](../product/requirements.md) | `nomiflex-docs /nomiflex-cerebro-docs/Reglas-de-negocio-Nomiflex.md` |
| Reglas de negocio implementadas | [product/business-rules.md](../product/business-rules.md) | Extraídas de endpoints y servicios de `frontend @ 7ee22d7` |
| Backlog | [product/PRODUCT_BACKLOG.md](../product/PRODUCT_BACKLOG.md) | `PRODUCT_BACKLOG.md` heredado |
| Arquitectura de sistema | [architecture/system.md](../architecture/system.md) | `arquitectura.md` heredado |
| Modelo de datos | [architecture/data-model.md](../architecture/data-model.md) | `modelo-datos.md` heredado |
| API | [architecture/api-reference.md](../architecture/api-reference.md) | `referencia-api.md` heredado |
| Componentes frontend | [architecture/component-architecture.md](../architecture/component-architecture.md) | `frontend/docs/architecture/componentes.md` |
| Stack y convenciones | [engineering/stack-and-conventions.md](../engineering/stack-and-conventions.md) | `stack-y-convenciones.md` heredado |
| Decisiones | [engineering/decisions.md](../engineering/decisions.md) | `decisiones.md` heredado |
| Deuda técnica | [engineering/technical-debt.md](../engineering/technical-debt.md) | `deudas-tecnicas.md` heredado |
| Preguntas abiertas | [status/open-questions.md](./open-questions.md) | `dudas-tecnicas.md` heredado |
| Instalación | [operations/installation.md](../operations/installation.md) | `instalacion-desarrollo.md` heredado |
| Despliegue | [operations/deployment.md](../operations/deployment.md) | `operacion-despliegue.md` heredado |
| Seguridad | [operations/security.md](../operations/security.md) | `permisos-seguridad.md` heredado |
| Pruebas | [quality/testing-strategy.md](../quality/testing-strategy.md) | `estrategia-pruebas.md` heredado |
| Auditoría API y seguridad | [audits/backend/2026-12-17-api-security-review.md](../audits/backend/2026-12-17-api-security-review.md) | Revisión estática de los 17 Route Handlers y auth/proxy en `frontend @ 7ee22d7` |
| Baseline técnica | [audits/baseline/2026-12-16-technical-baseline.md](../audits/baseline/2026-12-16-technical-baseline.md) | `frontend/docs/baseline/` |
| Auditoría visual | [audits/frontend/2026-12-16-visual-audit.md](../audits/frontend/2026-12-16-visual-audit.md) | `frontend/docs/audits/` |
| Trello vs código | [audits/frontend/2026-12-17-trello-vs-code.md](../audits/frontend/2026-12-17-trello-vs-code.md) | `frontend/docs/audits/` |
| Rediseño visual | [design/2026-12-16-nomiflex-redesign.md](../design/2026-12-16-nomiflex-redesign.md) | `frontend/docs/design/` |

## Pendiente de migración o consolidación

| Fuente | Destino / tratamiento |
|---|---|
| `README.md` del cerebro heredado | Consolidar información útil en la portada canónica; evitar mantener dos índices maestros. |
| `indice-estado.md` heredado | Reemplazado por este índice. |
| `estado-actual.md` heredado y `frontend/docs/ESTADO-ACTUAL.md` | No copiar literalmente: contienen cortes y referencias locales/remotas que requieren reconciliación. El estado remoto verificado está en [current-status.md](./current-status.md). |
| `Nomiflex_Sprint_Backlog_Sprint_.md` | Copia preservada como [Nomiflex_Sprint_Backlog_Sprint_1.docx](../archive/historical/Nomiflex_Sprint_Backlog_Sprint_1.docx). La firma binaria `UEsDB` confirma contenedor ZIP/OOXML; el original se conserva sin cambios. |
| `flujoBack.webp`, `flujoFront.webp`, `flujoSistema.webp`, `dashboard.png` | Copiados sin transformación a [design/assets/](../design/assets/); las fuentes originales permanecen intactas. |
| `implementation_plan.md` y `auditoria-sistema-visual.txt` | Archivar como material histórico después de revisar referencias. |
| Separación de reglas de negocio | Extraer de SRS a `docs/product/business-rules.md` solo después de identificar reglas y evitar duplicación. |

## Reglas de migración

1. Copiar y revisar antes de eliminar o renombrar.
2. Mantener una única fuente canónica por tema.
3. Corregir enlaces relativos al mover documentos.
4. Conservar fecha, rama y commit de cada auditoría.
5. No convertir requisitos aspiracionales en funcionalidades implementadas.
6. No inferir ni actualizar métricas sin ejecutar las comprobaciones correspondientes.
7. Cada documento migrado lleva una nota de procedencia y advertencia de revalidación.
