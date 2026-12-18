# Índice ejecutivo del conocimiento — Nomiflex

> Actualizado al **2026-12-17** (`frontend` @ `53fb943`, árbol limpio). Fuente de verdad del estado: código de `nomina-action-fitness`; en caso de duda, manda el código y se actualiza este cerebro.

## Visión rápida

- **Producto:** Nomiflex (SaaS de nómina y turnos para gimnasios); hoy instancia **single-tenant** de Action Fitness.
- **Stack:** Next.js 16.5.1 (App Router) · React 19.3.1 · TypeScript 6.0.2 strict · Prisma 7.10.1 + `@prisma/adapter-pg` · PostgreSQL (Supabase/Neon) · NextAuth 4 (JWT 30 días) · Tailwind CSS 4.3.5 · Zod 4.6.7 · Vitest 5.1.2.
- **Calidad:** 17 route handlers · 14 archivos de test / 113 tests · typecheck 0 errores · ESLint 0 errores / 22 warnings · 0 `any` en `src/` (sin `generated`).
- **Pendiente inmediato:** E2.2 fórmula única de liquidación (tabla `$1.318.609` vs. desprendible `$1.070.720`) y actualizar salarios mínimos 2027 a `$1.927.746` en base; luego seguridad E1 y multitenancy Etapa 5.

## Actual y obligatorio

- `estado-actual.md`: qué existe realmente hoy, pendientes inmediatos y contradicciones.
- `arquitectura.md`: estructura real, capas, modelo de datos, 17 endpoints, seguridad, quincenas y motor de cálculo.
- `stack-y-convenciones.md`: versiones reales, scripts, convenciones de código/UI/API, parámetros legales y pruebas.
- `modelo-datos.md`: entidades, enums, relaciones e índices actuales y debilidades del esquema.
- `referencia-api.md`: rutas HTTP, filtros, permisos y brechas.
- `permisos-seguridad.md`: roles, matriz de permisos, proxy y riesgos de seguridad.
- `instalacion-desarrollo.md`: requisitos, entorno, comandos y convenciones rápidas.
- `operacion-despliegue.md`: despliegue, migraciones, secretos, respaldos y restauración.
- `estrategia-pruebas.md`: suite actual, CI, brechas de QA y criterios de aceptación.

## Reglas y decisiones

- `Reglas-de-negocio-Nomiflex.md`: SRS v1.2 (producto objetivo SaaS + reglas vigentes implementadas).
- `decisiones.md`: acuerdos cerrados que no deben revertirse (redondeo, jornada nocturna, inmutabilidad, parámetros por año, etc.).
- `dudas-tecnicas.md`: definiciones pendientes antes de tocar ciertas áreas.
- `deudas-tecnicas.md`: mejoras, riesgos y hallazgos C1–C6 / I1–I11 con roadmap E0–E6.

## Producto

- `PRODUCT_BACKLOG.md`: épicas e historias HU-01–HU-15 con estado al 2026-12-17 y relación con el roadmap.
- `README.md`: portada, estado en una línea, índice y regla de trabajo con IA.
- `Nomiflex_Sprint_Backlog_Sprint_.md`: `.docx` de Word con extensión `.md` del plan Sprint 1 (multitenancy) **no ejecutado**; incluye nota de alineación 2026-12-17.
- `flujoBack.webp`, `flujoFront.webp`, `flujoSistema.webp`: diagramas de flujo de referencia.

## Criterio de actualización

Actualizar la documentación al modificar:

- Modelo Prisma o relaciones.
- Endpoints o permisos.
- Estados de período o turnos.
- Cálculos laborales o parámetros legales.
- Proceso de despliegue, migraciones o respaldo.
- Dependencias o versiones.
- Contratos de exportación y PDF/Excel.

No mezclar información aspiracional con estado implementado. Registrar futuras funciones como pendientes y requisitos cerrados como decisiones vigentes. Al cerrar una etapa del roadmap (E0–E6), reflejar el avance en `deudas-tecnicas.md`, `arquitectura.md`, `estado-actual.md` y la baseline del repo de código.
