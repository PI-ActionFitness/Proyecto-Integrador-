# ADR-004 — Reconciliación de las migraciones del backend con la base compartida

- **Estado:** Aceptada el 2026-12-20 por Santiago Otalora (R-1..R-9 con la opción recomendada; reset de nomiflex_dev autorizado)
- **Fecha:** 2026-12-20
- **Autor:** backend-arquitecto · Solicitado por: Santiago Otalora
- **HU:** tarea técnica previa a la implementación de HU-3.1 (sin tarjeta de Trello, como la fundación técnica)
- **Relacionado:** D-04, D-07 (`backend/AGENTS.md` §1.2), §3.4 (equipo junior); ADR-002 (lo reemplaza en sus puntos 1 y 3); `backend/docs/hu/HU-3.1.md` §2; `backend/memory.md` pendiente 15
- **Autorización:** el equipo frontend autorizó que el backend cambie lo necesario para que no haya conflictos con la base real (Santiago, 2026-12-20). Este ADR **no** cambia archivos ni ramas del frontend: el aviso es solo un mensaje de WhatsApp (sección 7).

## Glosario corto (para leer el resto)
- **Migración:** carpeta `prisma/migrations/<nombre>/migration.sql` con el SQL que cambia la estructura de la BD.
- **`_prisma_migrations`:** tabla que Prisma crea en cada BD. Guarda, por cada migración ya aplicada, su **nombre de carpeta** y su **checksum**.
- **Checksum:** huella SHA-256 del archivo `migration.sql`. Si cambia un solo byte (incluido un salto de línea Windows `CRLF` en vez de `LF`), la huella es otra.
- **Base real / compartida:** la PostgreSQL que hoy usa la app Next (frontend) en producción. El backend nunca ha aplicado nada ahí.
- **`migrate deploy`:** aplica, en orden de nombre, las migraciones de la carpeta que **no** están en `_prisma_migrations`. No borra nada por sí mismo.
- **FK (clave foránea):** regla de la BD que obliga a que `Location.companyId` exista en `Company.id`.

## 1. Contexto (hechos verificados el 2026-12-20)

### 1.1 Dos historias de migraciones sobre la misma BD
| Carpeta | Migraciones |
|---|---|
| Frontend (`origin/frontend` @ `cc5cbaa`, `prisma/migrations`) | `0_init`, `1_locations_and_ai_cache`, `2_worklog_extra_day`, `3_user_must_change_password` |
| Backend (`backend/prisma/migrations`) | `0_init`, `20261217170000_add_ai_audit_cache`, `20261218120000_add_company_tenancy`, `20261218150000_add_auth_two_factor` |

- `0_init` es **idéntica** en las dos (mismo SHA-256).
- `1_locations_and_ai_cache` (frontend): quita el índice único global `Location_name_key`; añade a `Location` las columnas `companyId TEXT NOT NULL DEFAULT 'default'` (sin FK) e `isActive BOOLEAN NOT NULL DEFAULT true`; crea la tabla `AiAuditCache` (igual que la migración `20261217170000_add_ai_audit_cache` del backend); crea los índices `Location_companyId_idx`, `Location_companyId_name_key` (único) y `Location_companyId_costCenterCode_key` (único). Su commit (`0785265`) dice que esos cambios ya estaban en la base real por `db push` y que la migración se marcó como aplicada con `migrate resolve`.
- `2_worklog_extra_day`: `WorkLog.isExtraDay BOOLEAN NOT NULL DEFAULT false`.
- `3_user_must_change_password`: `User.mustChangePassword BOOLEAN NOT NULL DEFAULT false`.
- El schema del frontend no tiene `Company`; su código escribe y filtra `Location.companyId = 'default'`.
- El CI del frontend aplica sus migraciones a una BD vacía y luego exige que coincidan **exactamente** con su `schema.prisma` (`migrate diff --exit-code`).
- Las migraciones del backend **solo** se aplicaron en `nomiflex_dev` y `nomiflex_test` (PostgreSQL local de Santiago). Yesid aún no ha trabajado.
- El estado exacto de la base real **no** está verificado (según Maryuris, `1_` está aplicada; `2_` y `3_` probablemente también).

### 1.2 Qué fallaría hoy si se aplicaran las del backend en la base real
1. `20261217170000_add_ai_audit_cache`: `CREATE TABLE "AiAuditCache"` → error, la tabla ya existe.
2. `20261218120000_add_company_tenancy`: `ADD COLUMN "companyId"` en `Location` y `CREATE INDEX "Location_companyId_idx"` → error, ya existen; y la FK de `Location` es imposible porque las filas tienen `'default'`, que no existe en `Company`.
3. Aunque se arreglara lo anterior, el `schema.prisma` del backend no tiene `isExtraDay`, `mustChangePassword`, `Location.isActive` ni los únicos por empresa: `db:check` vería diferencias (deriva).

### 1.3 Un detalle de Prisma que condiciona los nombres
Prisma ordena las carpetas por **nombre, carácter a carácter**. El carácter `0` va antes que `_`, así que hoy el orden sería:
`0_init`, `1_…`, `20261217…`, `20261218…`, `2_…`, `3_…` (los timestamps quedan **antes** de `2_` y `3_`).
Consecuencias: en una BD nueva, `2_` y `3_` se aplicarían después de las del backend (una migración futura del backend que tocara `isExtraDay` o `mustChangePassword` fallaría), y en la base real el orden de lo aplicado (`0_`, `1_`, `2_`, `3_`) no coincidiría con el de la carpeta, lo que puede hacer que `prisma migrate status` informe "historial divergente".

## 2. Decisión (opción recomendada en cada punto)

### 2.1 La carpeta del backend contiene la historia real completa (R-1, R-2, R-3)
Carpeta `backend/prisma/migrations` después del cambio:
```
0_init                                    (sin cambios; idéntica a la del frontend)
1_locations_and_ai_cache                  (NUEVA: copia byte a byte del frontend)
2_worklog_extra_day                       (NUEVA: copia byte a byte del frontend)
3_user_must_change_password               (NUEVA: copia byte a byte del frontend)
4_20261218120000_add_company_tenancy      (renombrada y REESCRITA, ver 2.2)
4_20261218150000_add_auth_two_factor      (renombrada; contenido sin cambios)
migration_lock.toml                       (sin cambios; idéntico al del frontend)
```
y se **elimina** `20261217170000_add_ai_audit_cache` (la tabla la crea `1_`).

Por qué funciona:
- Con el **mismo nombre** y el **mismo contenido**, Prisma ve `0_`–`3_` como ya aplicadas en la base real y no las repite. En una BD nueva las aplica en orden y deja la BD igual que la real.
- `1_` va **siempre** antes que cualquier migración `4_…`: cuando se ejecuta la del backend, `Location.companyId`, `isActive`, los índices y `AiAuditCache` ya existen en **cualquier** BD (nueva o real). Por eso el SQL del backend no necesita `IF NOT EXISTS` (R-5): la historia es la misma en todas partes.
- El prefijo `4_` solo sirve para que las migraciones del backend queden **después** de `3_`; el timestamp de Prisma (`AAAAMMDDHHMMSS`) las ordena entre sí y evita que dos personas creen el mismo nombre. Regla para las nuevas: `npx prisma migrate dev --create-only --name <nombre>`, y antes de aplicarla se renombra la carpeta anteponiendo `4_` (p. ej. `20261221090000_x` → `4_20261221090000_x`).
- Las migraciones `4_…` renombradas **nunca** se aplicaron en la base real, así que renombrarlas o reescribirlas no afecta a nadie fuera de las BD locales (ver 2.5).

Cómo copiar sin alterar bytes (Git Bash, desde la raíz del repo; repetir para `2_` y `3_`):
```bash
mkdir -p backend/prisma/migrations/1_locations_and_ai_cache
git show origin/frontend:prisma/migrations/1_locations_and_ai_cache/migration.sql \
  > backend/prisma/migrations/1_locations_and_ai_cache/migration.sql
```
Saltos de línea: `backend/.gitattributes` ya tiene `prisma/migrations/**/*.sql text eol=lf` (y `.toml`), y `core.autocrlf=true` en la máquina de Santiago no lo cambia. No hace falta otro `.gitattributes`. Verificación obligatoria tras copiar (deben coincidir con el commit `cc5cbaa` del frontend):

| Migración | SHA-256 esperado (= `checksum` en `_prisma_migrations`) |
|---|---|
| `0_init` | `c48ce979d407ccc96c4d92a3ae8e1789ace870f0417322ed38a6c2228c7b1f4e` |
| `1_locations_and_ai_cache` | `99621fc956737591fe61c75720159413f211ec8cf4c5d85b14404be88643a5c7` |
| `2_worklog_extra_day` | `637fa40612be4c91effab7197aaa8a8b7842fc37909d88f680e077962c115bfb` |
| `3_user_must_change_password` | `8b9bf52b90339515995940384a5c61cdc2e1432c6d1e57518dafeb5efadfb966` |

```bash
sha256sum backend/prisma/migrations/{0,1,2,3}_*/migration.sql
# y después de commitear, que git no los convierta: git ls-files --eol backend/prisma/migrations  → "i/lf w/lf"
```

### 2.2 `add_company_tenancy` reescrita (R-4, R-5)
Nueva carpeta `4_20261218120000_add_company_tenancy/migration.sql`. Es la misma migración de antes **sin ninguna línea de `Location`** (columna, índice y FK ya los dejó `1_` en el estado de la base real):
```sql
-- HU-01 (reescrita por ADR-004): Company y companyId nullable con FK en las tablas que el frontend no conoce.
-- Location NO aparece: 1_locations_and_ai_cache (frontend) ya le puso companyId NOT NULL DEFAULT 'default'
-- y su índice. La FK de Location se pospone hasta el backfill de Action Fitness (ADR-004 R-4).

-- CreateEnum
CREATE TYPE "TaxRegime" AS ENUM ('RESPONSABLE_IVA', 'NO_RESPONSABLE_IVA', 'REGIMEN_SIMPLE', 'REGIMEN_ESPECIAL');

-- AlterTable (nullable: la app Next no escribe companyId en estas tablas, D-07)
ALTER TABLE "User" ADD COLUMN     "companyId" TEXT;
ALTER TABLE "Employee" ADD COLUMN     "companyId" TEXT;
ALTER TABLE "WorkLog" ADD COLUMN     "companyId" TEXT;
ALTER TABLE "PayrollPeriod" ADD COLUMN     "companyId" TEXT;
ALTER TABLE "AuditLog" ADD COLUMN     "companyId" TEXT;
ALTER TABLE "AiAuditCache" ADD COLUMN     "companyId" TEXT;

-- CreateTable
CREATE TABLE "Company" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nit" TEXT NOT NULL,
    "verificationDigit" INTEGER NOT NULL,
    "address" TEXT,
    "city" TEXT,
    "phone" TEXT,
    "taxRegime" "TaxRegime",
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Company_nit_key" ON "Company"("nit");
CREATE INDEX "User_companyId_idx" ON "User"("companyId");
CREATE INDEX "Employee_companyId_idx" ON "Employee"("companyId");
CREATE INDEX "WorkLog_companyId_idx" ON "WorkLog"("companyId");
CREATE INDEX "PayrollPeriod_companyId_idx" ON "PayrollPeriod"("companyId");
CREATE INDEX "AuditLog_companyId_idx" ON "AuditLog"("companyId");
CREATE INDEX "AiAuditCache_companyId_idx" ON "AiAuditCache"("companyId");

-- AddForeignKey (las filas actuales tienen NULL, que nunca viola una FK)
ALTER TABLE "User" ADD CONSTRAINT "User_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WorkLog" ADD CONSTRAINT "WorkLog_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PayrollPeriod" ADD CONSTRAINT "PayrollPeriod_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AiAuditCache" ADD CONSTRAINT "AiAuditCache_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
```
Sin `DROP`, sin `UPDATE` de datos, sin tocar filas `'default'`. `4_20261218150000_add_auth_two_factor` no cambia de contenido (no toca `Location` ni `AiAuditCache`).

**Location.companyId y las filas `'default'` (R-4, recomendada a):** el backend refleja la columna **tal como está en la base real** y **no** crea la FK todavía.
- El frontend sigue escribiendo y filtrando `'default'` sin romperse.
- Las sedes que crea el backend llevan el `id` real de la empresa (sale del JWT, AGENTS §6.3), nunca `'default'`; los `id` de `Company` son UUID, así que ninguna empresa del backend ve las sedes `'default'` y viceversa.
- La FK de `Location` se añade en una migración posterior, cuando exista la empresa Action Fitness (backfill pendiente del NIT real). Dirección que se propone para ese momento (no se decide aquí): crear Action Fitness con `id = 'default'`, así las filas del frontend quedan válidas sin `UPDATE` y la FK se puede poner sin romper sus escrituras. Si en cambio se hiciera `UPDATE "Location" SET "companyId" = <uuid>`, el frontend dejaría de ver sus sedes (filtra por `'default'`).
- Excepción temporal a AGENTS §6.3 ("toda tabla operativa con FK a `Company`"): `Location` tiene `companyId` NOT NULL pero sin FK hasta el backfill. Riesgo y mitigación: el `@default("default")` haría que un `create` del backend que olvidara `companyId` guardara la sede en `'default'`; lo evitan la regla "todo método de repositorio exige `companyId`" y los tests de dos empresas de HU-3.1.

### 2.3 `schema.prisma` del backend alineado con la base real
Cambios (lo demás no cambia):
```prisma
model User {
  // ... campos actuales ...
  mustChangePassword Boolean @default(false) // columna del frontend (3_): reinicio de contraseña; el backend aún no la usa (ADR-004)
}

model Location {
  id             String     @id @default(uuid())
  // BD compartida (ADR-004): el frontend escribe 'default'. Sin FK a Company hasta el backfill de Action Fitness.
  // El backend SIEMPRE pasa el companyId del JWT; nunca depende de este default.
  companyId      String     @default("default")
  name           String     // único por empresa (@@unique), ya no en toda la BD
  costCenterCode String     // centro de costos; único por empresa
  isActive       Boolean    @default(true)
  createdAt      DateTime   @default(now())
  updatedAt      DateTime   @updatedAt
  employees      Employee[]
  workLogs       WorkLog[]

  @@unique([companyId, costCenterCode]) // "Location_companyId_costCenterCode_key" (creado por 1_)
  @@unique([companyId, name])           // "Location_companyId_name_key" (creado por 1_)
  @@index([companyId])
}

model WorkLog {
  // ... campos actuales ...
  isExtraDay Boolean @default(false) // columna del frontend (2_); la usará HU-06 (ADR-004)
}

model Company {
  // ... se quita la línea `locations Location[]` (Location ya no tiene relación; no se usa en el código)
}
```
- `Location` pierde `company Company?` y `@unique` en `name`. Ningún archivo de `backend/src` usa `location.company` ni `company.locations` (verificado con `grep`); el registro de HU-01 crea la sede con `companyId: company.id`, que sigue funcionando.
- `User.company` (lo usa `auth`) y las relaciones de las otras 5 tablas no cambian. HU-2.2 no cambia.
- `npm run db:check` debe quedar sin diferencias.

### 2.4 Cambios de código y pruebas que arrastra (R-6, R-7)
Al copiar `1_`, el índice global `Location_name_key` desaparece del backend (ya no existe en la base real). Eso cambia HU-01, y se hace **en la misma tarea** para que las pruebas no queden rotas:
| Archivo | Cambio |
|---|---|
| `src/modules/companies/infrastructure/prisma-company-registration.repository.ts` | quitar el `.catch` que traduce `P2002` de la sede y el import de `LocationNameTakenError` (una empresa recién creada no tiene sedes: no puede chocar) |
| `src/modules/companies/domain/company-errors.ts` | borrar `LocationNameTakenError` |
| `.../prisma-company-registration.repository.spec.ts`, `.../register-company.use-case.spec.ts` | quitar los casos de `LocationNameTakenError` (el `P2002` de la sede se propaga como error inesperado) |
| `src/modules/companies/presentation/companies.controller.ts` | descripción del 409: "NIT o correo ya registrados" |
| `test/companies-register.int-spec.ts` (test "RNF-05: nombre de sede repetido") | se reemplaza por "dos empresas con el mismo nombre y código de sede ⇒ 201 y 201, cada sede con su `companyId`". El rollback (RNF-05) sigue cubierto por el test del correo repetido |
| `test/legacy-compat.int-spec.ts` | (1) el `INSERT` de `Location` al estilo Next deja `companyId = 'default'` (las otras 6 tablas siguen en `NULL`) e `isActive = true`; (2) el test "borrar una Company con filas asociadas falla por FK" usa `Employee` en vez de `Location`; (3) nuevo: `INSERT` en `WorkLog` y `User` al estilo Next ⇒ `isExtraDay = false`, `mustChangePassword = false` |
| `src/scripts/backfill-default-company.ts` | quitar `'Location'` de la lista de tablas, con comentario: "Location usa 'default' (frontend); se trata al decidir el backfill (ADR-004 R-4)". Evita que alguien lo ejecute y deje al frontend sin sedes. El script sigue sin ejecutarse |

Esto adelanta lo que el §2 de HU-3.1 tenía como C-1 (ver 2.7).

### 2.5 BD locales: reset obligatorio (acción destructiva local, R-8)
Renombrar, borrar y reescribir migraciones que ya están en `nomiflex_dev` y `nomiflex_test` hace que esas BD no coincidan con la carpeta. Hay que **borrarlas y recrearlas**:
- `nomiflex_dev`: `npx prisma migrate reset` (dentro de `backend/`). **Borra todos sus datos** (p. ej. un SUPER_ADMIN o empresas creadas a mano para probar). **Requiere confirmación explícita de Santiago** antes de ejecutarlo.
- `nomiflex_test`: `npm run test:int` ya ejecuta `prisma migrate reset --force` en `test/global-setup.ts`; se recrea sola.
- Yesid: si ya creó BD locales, al hacer `pull` debe resetearlas igual.
- Nunca se ejecuta `migrate reset` ni `migrate dev` contra la base real.

### 2.6 Verificación (orden y criterio de éxito)
1. **Checksums** de `0_`–`3_` iguales a la tabla de 2.1.
2. `npm run test` · `npm run lint` · `npm run build` en verde.
3. Reset de `nomiflex_dev` (con confirmación) → `npm run db:check` sin diferencias → `npx prisma migrate status` "Database schema is up to date".
4. `npm run test:int` en verde (BD nueva desde cero con toda la carpeta).
5. **Simulación de la base real** en una BD local nueva y desechable `nomiflex_sim` (en Git Bash, dentro de `backend/`; `SIM` = cadena de conexión a `nomiflex_sim`):
   ```bash
   psql "$SIM_ADMIN" -c 'CREATE DATABASE nomiflex_sim'
   # a) Solo las 4 del frontend, como en la real: SQL aplicado y luego marcado como aplicado (así se hizo con 0_ y 1_ en la real)
   for m in 0_init 1_locations_and_ai_cache 2_worklog_extra_day 3_user_must_change_password; do
     psql "$SIM" -v ON_ERROR_STOP=1 -f prisma/migrations/$m/migration.sql
     DIRECT_URL="$SIM" npx prisma migrate resolve --applied $m
   done
   # b) Datos al estilo del frontend
   psql "$SIM" -c "INSERT INTO \"Location\"(\"id\",\"name\",\"costCenterCode\",\"updatedAt\") VALUES ('l1','CC Viva','075',now())"
   psql "$SIM" -c "INSERT INTO \"User\"(\"id\",\"email\",\"password\",\"updatedAt\") VALUES ('u1','x@x.co','h',now())"
   # c) El backend encima
   DIRECT_URL="$SIM" npx prisma migrate deploy        # debe aplicar SOLO las dos 4_… sin errores
   DIRECT_URL="$SIM" npx prisma migrate status        # "Database schema is up to date"
   DIRECT_URL="$SIM" npm run db:check                 # sin diferencias
   psql "$SIM" -c 'SELECT "companyId","isActive" FROM "Location"'   # sigue 'default' | true
   psql "$SIM" -c "INSERT INTO \"Location\"(\"id\",\"name\",\"costCenterCode\",\"updatedAt\") VALUES ('l2','CC Norte','046',now())"  # el frontend sigue pudiendo crear sedes
   psql "$SIM_ADMIN" -c 'DROP DATABASE nomiflex_sim'
   ```
   Éxito = ningún error, solo se aplican las `4_…`, ninguna fila `'default'` cambia, `db:check` limpio. Esta prueba se registra en el §3 de HU-3.1.
6. **Base real (solo lectura, más adelante y con aprobación):** antes de cualquier `migrate deploy` del backend en la base real, quien tenga las credenciales (equipo frontend) ejecuta, con Santiago:
   ```sql
   SELECT migration_name, checksum, finished_at, rolled_back_at FROM _prisma_migrations ORDER BY started_at;
   ```
   y, desde una copia del schema del frontend, `npx prisma migrate diff --from-config-datasource --to-schema <schema-frontend> --exit-code` (no escribe nada).
   - `0_`–`3_` presentes, terminadas y con los checksums de 2.1 → se puede desplegar el backend (otra aprobación).
   - Falta `2_` o `3_` → `deploy` también las aplicaría: el frontend debe decidir antes si las quiere en la real.
   - Aparece `20261217170000_add_ai_audit_cache`, una fila sin `finished_at`, un checksum distinto o el `diff` con diferencias → **detenerse** y escalar; no desplegar.
   Aplicar las migraciones del backend en la base real **no** forma parte de este ADR.

### 2.7 Efecto en el §2 de HU-3.1 (ajustado en el expediente)
- HU-3.1 **ya no necesita migración**: `isActive`, quitar `Location_name_key` y los únicos por empresa vienen de `1_`. Se elimina `20261220120000_location_status_and_company_uniques`.
- C-1 queda absorbida por este ADR (el `DROP INDEX` lo hizo el frontend en `1_`; el backend solo copia la migración). Los cambios de HU-01 y de `legacy-compat` pasan a 2.4.
- El modelo `Location` de HU-3.1 es el de 2.3 (`companyId: string`, nunca `null`).
- Orden: esta reconciliación es el **paso 0** de la implementación de HU-3.1.

### 2.8 Regla de coordinación futura (R-9; sustituye al punto 3 de ADR-002)
El punto 3 de ADR-002 ("el backend es la única fuente de migraciones") nunca se comunicó y el frontend siguió creando migraciones (`1_`–`3_`). Se propone:
1. **Avisar antes de crear** una migración que vaya a la base compartida: nombre de carpeta y tablas que toca (WhatsApp del equipo).
2. **Nombres nuevos (ambos equipos):** `4_AAAAMMDDHHMMSS_<nombre>`. Nadie reutiliza ni renombra `0_init`, `1_locations_and_ai_cache`, `2_worklog_extra_day`, `3_user_must_change_password`, `4_20261218120000_add_company_tenancy`, `4_20261218150000_add_auth_two_factor`. Una migración ya aplicada en la base real **nunca** se edita.
3. **Una sola historia completa en `backend/prisma/migrations`:** toda migración del frontend se copia ahí byte a byte (mismo nombre) **antes** de aplicarla en la real. Las del backend **no** se copian a la carpeta del frontend mientras su `schema.prisma` no tenga `Company` (su CI exige que migraciones y schema coincidan). Por eso `prisma migrate status` del frontend mostrará migraciones `4_…` "no encontradas localmente": es esperado.
4. **Zonas del backend** (el frontend no las cambia sin coordinar): modelo `Company` y enum `TaxRegime`; columnas `companyId` de todas las tablas; índices y únicos de `Location`; enum `UserRole` (`SUPER_ADMIN`); columnas de auth de `User` (`tokenVersion`, `totp*`); tablas `RefreshToken`, `RecoveryCode`, `AuthRateLimit`.
5. **Aplicar en la base real:** solo con `prisma migrate deploy` (nunca `db push`, `migrate dev` ni `migrate reset`), después de la consulta de 2.6 punto 6. Las migraciones del backend las aplica Santiago con aprobación y aviso previo al frontend.

## 3. Alternativas consideradas
- **Mantener los timestamps del backend** (sin `4_`): funciona en la base real si `deploy` solo mira qué falta, pero en BD nuevas `2_` y `3_` irían al final y `migrate status` puede marcar historial divergente. Confuso para el equipo.
- **Numeración consecutiva `4_`, `5_`, `6_`…** (estilo frontend): simple hasta la 9; `10_x` se ordena entre `1_` y `2_` y rompe el orden.
- **Migración del backend tolerante (`IF NOT EXISTS`) en vez de copiar `1_`–`3_`:** deja dos migraciones distintas para el mismo cambio (ADR-002 lo prohíbe), no crea `isExtraDay`/`mustChangePassword` y obliga a SQL defensivo en cada migración.
- **Crear ya una `Company` con `id = 'default'` en la migración** para poner la FK de `Location`: mete datos inventados (NIT y razón social) en la base real dentro de una migración (ADR-002 punto 6 lo prohíbe) y se adelanta al backfill con el NIT real.
- **FK `NOT VALID`** (solo revisa filas nuevas): las sedes nuevas del frontend con `'default'` fallarían.
- **Baseline sintético o esquemas PostgreSQL separados:** descartados en ADR-002 por las mismas razones.

## 4. Consecuencias
- El backend puede, más adelante y con aprobación, desplegarse sobre la base real sin errores y sin tocar datos del frontend.
- Las BD locales del backend se resetean una vez (2.5).
- HU-01 pierde el 409 por nombre de sede en el registro (era un efecto del índice global, que ya no existe en la real).
- `Location` queda sin FK hasta el backfill; el aislamiento depende del código y de los tests de dos empresas.
- El backend no usa todavía `mustChangePassword`: si el frontend marca a un usuario y este entra por el backend, no se le obliga a cambiar la contraseña. Se revisa en HU-04 (pendiente).
- El frontend recibe solo un mensaje de WhatsApp (sección 7); sus ramas y archivos no se tocan desde el backend.

## 5. Orden de implementación (pasos pequeños verificables)
1. Copiar `1_`, `2_`, `3_`; comprobar checksums. ✔ tabla 2.1.
2. Borrar `20261217170000_add_ai_audit_cache`; renombrar las dos del backend a `4_…`; reescribir `4_20261218120000_add_company_tenancy` (2.2).
3. `schema.prisma` (2.3); `npx prisma validate`; `npx prisma generate`.
4. Código y pruebas de 2.4. ✔ `test`, `lint`, `build`.
5. Con confirmación de Santiago: reset de `nomiflex_dev`; `db:check`; `migrate status`. ✔ limpio.
6. `test:int`. ✔ verde.
7. Simulación `nomiflex_sim` (2.6.5). ✔ criterio de éxito.
8. Cierre: `memory.md`, nota en `AGENTS.md` (sección 6), §3 de HU-3.1, progreso de Santiago, `history-log.md`; enviar el mensaje de WhatsApp al frontend.

## 6. Nota propuesta para `backend/AGENTS.md` y `backend/memory.md` (se escribe al aprobar)
- **AGENTS.md §1.2, D-07, añadir al final:** "Historia de migraciones única y completa en `backend/prisma/migrations` (incluye las del frontend copiadas byte a byte); nombres nuevos `4_AAAAMMDDHHMMSS_<nombre>`; `Location.companyId` sin FK hasta el backfill (ADR-004)."
- **AGENTS.md §4, convención 12, sustituir por:** "*(ADR-004)* Migraciones: `backend/prisma/migrations` contiene la historia completa de la BD compartida. Las del frontend se copian byte a byte con el mismo nombre antes de aplicarlas; las nuevas se llaman `4_AAAAMMDDHHMMSS_<nombre>` (crear con `migrate dev --create-only` y renombrar). Nunca se edita una migración aplicada en la base real. `migrate dev`/`reset` solo en BD local; en la real, solo `migrate deploy` tras revisar `_prisma_migrations`."
- **AGENTS.md §6.3, añadir:** "Excepción temporal: `Location.companyId` es NOT NULL con default `'default'` (frontend) y sin FK hasta el backfill de Action Fitness (ADR-004)."
- **memory.md → Decisiones:** "2026-12-20 — ADR-004 aprobado: historia de migraciones unificada (`0_`–`3_` del frontend + `4_…` del backend), `add_company_tenancy` sin `Location`, `Location` como en la base real sin FK, HU-3.1 sin migración propia; BD locales reseteadas."

## 7. Aviso al equipo frontend (solo WhatsApp)
Decisión de Santiago (2026-12-20): el backend **no escribe nada** en la rama del frontend (ni código, ni docs, ni comentarios en su `schema.prisma`). Sus ramas no cambian. El único aviso es este mensaje, que envía Santiago:

> Hola equipo. Revisando la base real vimos que las migraciones del backend chocaban con las suyas (AiAuditCache y Location.companyId). Ya lo arreglamos del lado del backend: copiamos sus migraciones 0_ a 3_ tal cual y las nuestras van después (4_…), sin tocar Location ni los 'default'. A ustedes no les cambia nada en el código. Solo pedimos: 1) avísennos antes de crear una migración nueva y nómbrenla 4_AAAAMMDDHHMMSS_nombre; 2) no editen ni renombren migraciones ya aplicadas; 3) no cambien Company, companyId, los índices de Location ni el rol SUPER_ADMIN sin hablarlo; 4) en la base real solo migrate deploy, nunca db push. Antes de desplegar el backend necesitamos que alguien con acceso corra un SELECT de solo lectura a _prisma_migrations. ¿Quién puede? Detalle en backend/docs/adr/ADR-004.

## 8. Decisiones que requieren aprobación (recomendada primero)
| # | Decisión | Recomendada (a) | Alternativas |
|---|---|---|---|
| R-1 | Historia del backend = historia real completa | a) Copiar `1_`, `2_`, `3_` byte a byte con el mismo nombre | b) Migraciones tolerantes con `IF NOT EXISTS` sin copiar · c) Baseline sintético |
| R-2 | Nombres de las migraciones del backend | a) Prefijo `4_` + timestamp (`4_20261218120000_…`), también para las futuras de ambos equipos | b) `4_`, `5_`, `6_`… (rompe en `10_`) · c) Mantener timestamps (orden distinto en BD nuevas, posible "historial divergente") |
| R-3 | Migración duplicada de `AiAuditCache` | a) Borrarla de la carpeta (nunca se aplicó en la real) | b) Dejarla con `IF NOT EXISTS` (dos migraciones para lo mismo) |
| R-4 | `Location.companyId` y FK | a) Reflejar la columna como en la real (`NOT NULL DEFAULT 'default'`), sin FK hasta el backfill; al hacer el backfill, valorar Action Fitness con `id = 'default'` | b) Insertar ya una `Company 'default'` en la migración (datos inventados en la real) · c) FK `NOT VALID` (rompe escrituras del frontend) |
| R-5 | SQL de las migraciones `4_…` | a) SQL normal, sin `IF NOT EXISTS` (la historia es la misma en todas las BD) + verificación de la real antes de desplegar | b) `IF NOT EXISTS` en todo (más defensivo, más difícil de leer) |
| R-6 | Ajustes de HU-01 y `legacy-compat` | a) En esta misma tarea (si no, `test:int` queda roto) | b) Dentro de HU-3.1 |
| R-7 | Script de backfill | a) Quitar `Location` de su lista con un comentario; el backfill completo se diseña aparte | b) Dejarlo igual (si alguien lo ejecuta, no actualiza las sedes `'default'`; si se "arregla" con `UPDATE`, el frontend pierde sus sedes) |
| R-8 | Reset de BD locales | a) Reset de `nomiflex_dev` **con confirmación explícita de Santiago**; `nomiflex_test` se recrea sola con `test:int` | b) No editar migraciones aplicadas en local y crear una migración correctora (más compleja y no resuelve el orden) |
| R-9 | Regla de coordinación (2.8) y aviso al frontend (sección 7) | a) Aprobar 2.8, registrar en `AGENTS.md`/`memory.md` y enviar el mensaje de WhatsApp de la sección 7 (nada se escribe en la rama del frontend) | b) Mantener ADR-002 punto 3 tal cual (backend única fuente), ya superado por los hechos |
