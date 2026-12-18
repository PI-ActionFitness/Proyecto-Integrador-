# ADR-001 — Fundación técnica del backend (stack, versiones y módulo ESM)

- **Estado:** Aceptada (Santiago Otalora, 2026-12-18)
- **Fecha:** 2026-12-18
- **HU:** HU-01 (incluye la fundación técnica, decisión del 2026-12-18)
- **Relacionado:** D-01, D-04, D-06 (`backend/AGENTS.md` §1.2); `backend/docs/hu/HU-01.md` §2

## Contexto
`backend/AGENTS.md` §2 dejó como "Propuesto" la validación, la configuración, la seguridad HTTP, Swagger, el logger y los tests,
a confirmar en el primer expediente. El responsable aprobó en HU-01: prefijo `/api/v1`, envelope `{ success, data, error }`,
Vitest y PostgreSQL local en Docker. Hechos verificados en npm el 2026-12-18:

- `@nestjs/core` y `@nestjs/common` 12.7.2 se publican como **ESM** (`"type": "module"`).
- `@nestjs/swagger` 12.1.3 exige TypeScript `^5.5 || ^6.0`; `typescript-eslint` 8.76.0 exige TS `< 6.1`; `@nestjs/cli` 12 usa TS `~6.0.2`.
- La etiqueta `latest` de `prisma` apunta a `8.0.0-rc.45`; la última estable 7 es 7.10.1 (la que usa la app Next).
- `vitest` 5.1.2 declara `vite` como *peer* obligatorio.

## Decisión
1. **NestJS 12.7.2** y proyecto **ESM**: `"type": "module"`, `module`/`moduleResolution: "nodenext"`, imports relativos con extensión `.js`,
   decoradores *legacy* (`experimentalDecorators` + `emitDecoratorMetadata`) tras verificarlo en la versión instalada.
2. **TypeScript 6.0.3** (no 7.x) por compatibilidad con Swagger y typescript-eslint.
3. **Prisma 7.10.1** exacto + `@prisma/adapter-pg` 7.10.1; generador `prisma-client` con salida en `backend/src/generated/prisma` (ESM).
4. Versiones **exactas** (`--save-exact`) para todas las dependencias; la lista y el motivo de cada una están en HU-01 §2.
5. Configuración con `@nestjs/config` y validación con **class-validator** (sin joi ni zod: no añade dependencias).
6. Seguridad HTTP: `helmet`, CORS con lista blanca, `@nestjs/throttler` (almacenamiento en memoria hasta decidir despliegue).
7. Swagger en `/api/docs` con `@ApiProperty` explícito (sin plugin de CLI).
8. Logger: `Logger` de Nest; sin pino en HU-01.
9. Tests: Vitest + `unplugin-swc` + `@swc/core` (metadatos de decoradores), Supertest para integración, PostgreSQL 17 en Docker
   (`nomiflex_dev` y `nomiflex_test`).
10. Lint: ESLint 10 + typescript-eslint + `no-restricted-imports` por capa, que hace cumplir la regla de dependencias de AGENTS §3.2.

## Alternativas consideradas
- **NestJS 11.2.14 en CommonJS:** más ejemplos y documentación disponibles, pero versión anterior; habría que migrar más adelante.
- **joi / zod** para variables de entorno: dependencia extra para un único uso.
- **Jest:** el resto del proyecto usa Vitest y el responsable lo aprobó (decisión 7 de HU-01).
- **pino:** útil para logs estructurados; se pospone hasta que haya despliegue y necesidad real.

## Consecuencias
- Todo import relativo lleva `.js`; hay que evitar ciclos de importación entre archivos con decoradores (ESM + metadatos).
- Si Nest 12 presenta un problema bloqueante con ESM o con `nest build`, se usa `tsc` directamente o se vuelve a evaluar la alternativa Nest 11 con un nuevo ADR.
- Nunca usar `npm i prisma@latest` mientras `latest` sea una versión 8 rc.
