# Índice de conocimiento y plan de migración

Este índice evita perder documentos durante la reorganización. Las rutas de origen se mantienen intactas hasta completar la migración y revisar enlaces entrantes.

| Fuente heredada | Destino canónico | Acción |
|---|---|---|
| `nomiflex-docs /nomiflex-cerebro-docs/README.md` | `docs/README.md` | Sustituido por el índice canónico; conservar origen hasta validar referencias. |
| `Reglas-de-negocio-Nomiflex.md` | `docs/product/requirements.md` y `business-rules.md` | Separar requisitos del producto y reglas de negocio sin duplicar. |
| `PRODUCT_BACKLOG.md` | `docs/product/PRODUCT_BACKLOG.md` | Migrar como backlog del producto; revisar estados y referencias. |
| `arquitectura.md` | `docs/architecture/system.md` | Actualizar contra el código actual. |
| `modelo-datos.md` | `docs/architecture/data-model.md` | Revalidar contra Prisma schema y migraciones. |
| `referencia-api.md` | `docs/architecture/api-reference.md` | Revalidar rutas, métodos, permisos y respuestas. |
| `docs/architecture/componentes.md` | `docs/architecture/component-architecture.md` | Mantener como arquitectura de frontend. |
| `stack-y-convenciones.md` | `docs/engineering/stack-and-conventions.md` | Revalidar versiones y scripts en manifiestos actuales. |
| `decisiones.md` | `docs/engineering/decisions.md` | Distinguir decisiones aprobadas de hipótesis. |
| `deudas-tecnicas.md` | `docs/engineering/technical-debt.md` | Consolidar con hallazgos de auditoría, conservando identificadores. |
| `dudas-tecnicas.md` | `docs/status/open-questions.md` | Convertir en decisiones pendientes con responsable/impacto cuando se conozcan. |
| `estado-actual.md` y `docs/ESTADO-ACTUAL.md` | `docs/status/current-status.md` | Consolidar sin mezclar cortes ni estado local/remoto. |
| `indice-estado.md` | Este documento | Reemplazo del índice heredado. |
| `instalacion-desarrollo.md` | `docs/operations/installation.md` | Revalidar comandos y variables. |
| `operacion-despliegue.md` | `docs/operations/deployment.md` | Revalidar proveedor y proceso real. |
| `permisos-seguridad.md` | `docs/operations/security.md` | Revalidar autorización en cada handler y middleware/proxy. |
| `estrategia-pruebas.md` | `docs/quality/testing-strategy.md` | Revalidar scripts, CI y cobertura existente. |
| `docs/baseline/2026-12-16-auditoria-baseline.md` | `docs/audits/baseline/2026-12-16-technical-baseline.md` | Preservar como evidencia histórica. |
| `docs/audits/2026-12-16-auditoria-visual.md` | `docs/audits/frontend/2026-12-16-visual-audit.md` | Preservar fecha y alcance. |
| `docs/audits/2026-12-17-trello-vs-codigo.md` | `docs/audits/frontend/2026-12-17-trello-vs-code.md` | Preservar fecha y ramas comparadas; reauditar si se usa como estado actual. |
| `docs/design/2026-12-16-rediseno-nomiflex.md` | `docs/design/2026-12-16-nomiflex-redesign.md` | Mantener como decisión/propuesta de diseño fechada. |
| `docs/dashboard.png` y diagramas WebP heredados | `docs/design/assets/` | Mover solo tras validar visualización y referencias. |
| `implementation_plan.md` y auditoría visual TXT | `docs/archive/historical/` | Material histórico; no usar como guía vigente. |
| `Nomiflex_Sprint_Backlog_Sprint_.md` | `docs/archive/historical/` | Verificar formato binario antes de renombrar; no asumir que es Markdown. |

## Reglas de migración

1. Copiar y revisar antes de eliminar o renombrar.
2. Mantener una única fuente canónica por tema.
3. Corregir enlaces relativos al mover documentos.
4. Conservar fecha, rama y commit de cada auditoría.
5. No convertir requisitos aspiracionales en funcionalidades implementadas.
6. No inferir ni actualizar métricas sin ejecutar las comprobaciones correspondientes.
