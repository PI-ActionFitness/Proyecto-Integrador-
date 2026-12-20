# Guía de estudio — HU-3.1 Sedes y centros de costos

Para: equipo backend (nivel junior). Objetivo: entender el módulo `locations`, dónde está lo difícil y en qué orden leerlo.
Decisiones: `backend/docs/hu/HU-3.1.md` (§1 análisis, §2 diseño) y `backend/docs/adr/ADR-004-reconciliacion-migraciones-bd-compartida.md`.

## 0. La idea en un párrafo

Una empresa tiene varias sedes (cada una con su código de centro de costos). El ADMIN las crea, las lista, las edita y las activa o desactiva (nunca se borran, para no perder el histórico). Lo importante: **una empresa jamás ve ni toca las sedes de otra**, y **siempre debe quedar al menos una sede activa**.

## 1. Glosario

| Término | Qué es, en simple |
|---|---|
| **Transacción** | Varias escrituras que se guardan todas juntas o ninguna. Aquí: la sede y su registro de auditoría. |
| **Bloqueo de fila** | Al actualizar una fila, PostgreSQL la retiene hasta que termina la transacción; otra transacción que quiera tocarla espera. |
| **Índice único compuesto** | Regla de la BD: la pareja `(companyId, name)` no se repite. Dos empresas sí pueden tener el mismo nombre. |
| **`mode: 'insensitive'`** | Opción de Prisma para comparar sin distinguir mayúsculas ("Norte" = "norte"). |
| **`P2002`** | Código de error de Prisma cuando la BD rechaza un valor repetido. |
| **Paginación** | Devolver la lista por trozos (`page`, `pageSize`) y un `meta` con el total, para no mandar la tabla entera. |
| **`'default'` del frontend** | `Location.companyId` vale `'default'` en las sedes que escribe la app Next. No tiene FK a `Company` (ADR-004); por eso la pertenencia la garantiza el repositorio, que siempre filtra por `companyId`. |

## 2. Orden de lectura

1. `prisma/schema.prisma` (modelo `Location`) y ADR-004 §2.2: por qué `companyId` no tiene FK.
2. `src/common/domain/location-policy.ts`: los límites de nombre y código (los usan el registro y `locations`).
3. `src/modules/locations/domain/location.repository.ts`: el puerto. **Todo método recibe `companyId`.**
4. `src/modules/locations/application/create-location.use-case.ts`: el caso de uso más corto; el `companyId` sale del actor (JWT), nunca del cuerpo.
5. `src/modules/locations/infrastructure/prisma-location.repository.ts`: lo difícil (`changeStatus`, `P2002`).
6. `src/modules/locations/presentation/locations.controller.ts` y `dto/`: rutas y validación. `active` va antes que `:id`.
7. `src/common/presentation/paginated.ts` y el interceptor: cómo `meta` llega al lado de `data`.
8. Tests: `locations/**/*.spec.ts`, `test/locations.int-spec.ts` y `test/locations-tenancy.int-spec.ts` (dos empresas).

## 3. Flujo: crear una sede

`POST /locations` → guard JWT pone el `Actor` → `@Roles('ADMIN')` → DTO valida y recorta espacios → `CreateLocationUseCase` comprueba nombre y código libres (sin mayúsculas, incluidas inactivas) → el repositorio crea la sede **y** el `AuditLog` en una transacción → respuesta `201` con `LocationResponseDto` (sin `companyId`).

## 4. Flujo difícil: desactivar la penúltima y la última a la vez

Empresa con 2 sedes activas, A y B. Dos ADMIN desactivan A y B al mismo tiempo.

1. Cada petición abre una transacción y actualiza la fila de la `Company` (`updatedAt`). Es el **bloqueo**.
2. La petición 1 llega primero y sigue; la 2 **espera** en ese paso.
3. La 1 cuenta las activas: 2. Como son más de 1, desactiva A, audita y termina (la transacción se confirma y el bloqueo se libera).
4. La 2 despierta, cuenta las activas: ahora 1. Como es la última, lanza `LastActiveLocationError` (409); la transacción se deshace.
5. Resultado: un 200, un 409 y una sede activa. Sin el bloqueo, las dos contarían "2" y la empresa quedaría con 0.

Activar no necesita el bloqueo: no puede dejar la empresa sin sedes.

## 5. Preguntas para comprobar que lo entendiste

- ¿Por qué `GET /locations/<id de otra empresa>` da 404 y no 403?
- ¿Qué pasaría si `findById` no filtrara por `companyId`?
- ¿Por qué el repositorio, y no el caso de uso, lanza `LastActiveLocationError`?
- ¿Por qué `isActive` en query no usa `@Type(() => Boolean)`?
