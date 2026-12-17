# Cerebro del Proyecto — Nomiflex (Action Fitness)

Repositorio central de contexto técnico, arquitectura, decisiones cerradas, dudas abiertas y deudas técnicas de **Nomiflex**, plataforma SaaS de gestión de nómina, control de turnos y liquidación laboral en Colombia (CST / Ley 2101).

> **Estado verificado al 2026-12-17** sobre `~/Documentos/nomina-action-fitness`, rama `frontend` @ `53fb943` (árbol limpio; `origin/frontend` en el mismo commit).
> El detalle de auditoría y evolución vive en el repo de código:
> - `docs/ESTADO-ACTUAL.md` (resumen de hecho y pendientes inmediatos en orden)
> - `docs/baseline/2026-12-16-auditoria-baseline.md` (métricas, hallazgos C1–C6 / I1–I11 y roadmap por etapas E0–E6)
> - `docs/audits/2026-12-16-auditoria-visual.md` (auditoría visual y WCAG)
> - `docs/design/2026-12-16-rediseno-nomiflex.md` (rediseño Nomiflex, marco y responsive)
> - `docs/architecture/componentes.md` (arquitectura modular de componentes y módulos nuevos de `lib`/`hooks`)
>
> Si este cerebro y el código difieren, manda el código; actualizar aquí.

## Estado actual en una línea

Next.js `16.5.1` (App Router) · React `19.3.1` · TypeScript `6.0.2` estricto · Prisma `7.10.1` + `@prisma/adapter-pg` sobre PostgreSQL (Supabase/Neon) · NextAuth `4.24.15` (JWT 30 días) · Tailwind CSS `4.3.5` (tokens en `globals.css`) · Zod `4.6.7`.
17 route handlers · 14 archivos de test / **113 tests pasando** · typecheck 0 errores · ESLint 0 errores / 22 warnings (solo reglas de hooks) · `any` en `src/` (sin `generated`): 0 (78 usos eliminados en `983381a`; `no-explicit-any` es error).
Implementado: registro/login con aprobación, turnos con reglas y cálculo en vivo, nómina quincenal, cierre/reapertura/pago de quincena, consolidado y analítica, PDF/Excel, importación masiva, auditoría parcial, parámetros legales 2026–2027, fechas de negocio en hora de Colombia y accesibilidad de modales/toasts. Módulos de apoyo: `enum-guards.ts`, `user-error-message.ts`, `colombia-time.ts`, `legal-parameters.ts`.
Pendiente inmediato: **decidir la fórmula única de liquidación (E2.2)** — la tabla quincenal paga dos veces las horas ordinarias del salario fijo y el desprendible omite las horas extra; actualizar en base los salarios mínimos 2027 (`$1.927.746` desde 01-01-2027). Después: multitenancy real (Etapa 5: `Organization`/`Membership`), seguridad crítica E1 (autoseed/PIN por defecto, revalidación de JWT, reset de contraseña, rate limit), fuente única de cálculo en servidor, más tests de endpoints críticos.

## Índice de Documentación

| Archivo | Propósito | Cuándo actualizar |
| :--- | :--- | :--- |
| `arquitectura.md` | Estructura real de carpetas, modelo de datos Prisma, endpoints, seguridad, flujo de quincenas y motor de cálculo. | Al crear módulos, endpoints, modelos o cambiar reglas estructurales. |
| `stack-y-convenciones.md` | Versiones reales del stack, scripts, convenciones de código/UI, parámetros legales y reglas del motor. | Al agregar/quitar librerías, cambiar convenciones o ajustar parámetros legales. |
| `decisiones.md` | Acuerdos técnicos y de negocio cerrados (redondeo, jornada nocturna, inmutabilidad, parámetros por año, etc.). | Cada vez que el equipo cierre una decisión técnica o legal. |
| `dudas-tecnicas.md` | Preguntas abiertas o definiciones pendientes antes de tocar ciertas áreas. | Al detectar ambigüedades o al resolverse una duda. |
| `deudas-tecnicas.md` | Pendientes técnicos verificados en el código actual (seguridad, integridad, limpieza, calidad). | Al cerrar un pendiente (marcar `[x]`) o detectar deuda nueva. |
| `indice-estado.md` | Índice ejecutivo del conocimiento, visión rápida y criterio de mantenimiento. | Al cambiar el estado o criterio de los documentos. |
| `estado-actual.md` | Capacidades implementadas, pendientes inmediatos y contradicciones conocidas. | Al actualizar el estado de implementación o resolver brechas. |
| `referencia-api.md` | Rutas HTTP (17 route handlers), filtros, permisos y brechas de API. | Al modificar o agregar rutas, filtros o validaciones. |
| `modelo-datos.md` | Enums, entidades, relaciones, índices y debilidades del esquema Prisma. | Al cambiar el modelo de datos o las relaciones. |
| `permisos-seguridad.md` | Matriz de roles/permisos, proxy y riesgos de seguridad. | Al modificar roles, permisos o controles de acceso. |
| `instalacion-desarrollo.md` | Requisitos, configuración local, scripts y comandos de desarrollo. | Al cambiar la configuración, dependencias o comandos. |
| `operacion-despliegue.md` | Migraciones, despliegue, secretos, respaldos y restauración. | Al modificar procesos de despliegue, migraciones o secretos. |
| `estrategia-pruebas.md` | Suite actual (14 archivos / 113 tests), CI, brechas de QA y criterios de aceptación. | Al agregar pruebas o identificar brechas de cobertura. |
| `Reglas-de-negocio-Nomiflex.md` | SRS: requisitos funcionales/no funcionales y reglas de negocio. Describe el objetivo SaaS multitenant; incluye nota de estado actual. | Al cambiar alcance, requisitos o reglas de negocio. |
| `PRODUCT_BACKLOG.md` | Épicas e historias de usuario con estado de implementación al 2026-12-17. | Al refinar historias o cambiar su estado. |
| `Nomiflex_Sprint_Backlog_Sprint_.md` | **Ojo: es un `.docx` (Word) con extensión `.md`.** Contiene el plan del Sprint 1 (multitenancy) aún no ejecutado; incluye nota de alineación 2026-12-17. | Al planificar/cerrar el Sprint 1 o convertirlo a Markdown. |
| `flujoBack.webp`, `flujoFront.webp`, `flujoSistema.webp` | Diagramas de flujo de referencia. | Si cambia la arquitectura representada. |

## Regla de Trabajo con IA (Claude Code / Desktop)

Antes de implementar cualquier historia de usuario de Trello o modificar el código del repositorio principal:
1. Ejecutar `git pull` en este repositorio (`nomiflex-cerebro-docs`) y en `nomina-action-fitness`.
2. Leer todos los archivos `.md` de esta carpeta y, para detalle de auditoría/roadmap, los de `docs/` del repo de código.
3. No contradecir lo registrado en `decisiones.md` ni la paleta/identidad visual de `src/app/globals.css` (ver `CLAUDE.md` §6).
4. Si surge una duda abierta, se resuelve una duda o se cierra/genera deuda técnica, actualizar `dudas-tecnicas.md`, `deudas-tecnicas.md` y `decisiones.md` según corresponda.
5. Al cerrar una etapa del roadmap (E0–E6), reflejar el avance en `deudas-tecnicas.md`, `arquitectura.md` y en la baseline del repo de código.
