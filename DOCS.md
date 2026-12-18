# 📐 Arquitectura Enterprise y Alcance del MVP — Nomiflex

Documento técnico oficial de referencia para el equipo de ingeniería de **Nomiflex** (SaaS Multi-Empresa de Nómina y Control de Turnos para Gimnasios).

---

## 1. Alcance del MVP

Para garantizar entregas incrementales de alto valor y evitar *scope creep*, el alcance del MVP queda delimitado así:

### ✅ In-Scope (Lo que SÍ construimos)
- **Multi-Tenancy lógico:** Registro de empresas (`Company`), creación de sedes (`Location`) por empresa y aislamiento estricto de datos mediante `companyId`.
- **Gestión de Personal y Roles:** Perfiles de colaboradores (`Employee`) con salario base, cargo y sede, y control de acceso basado en roles (`SUPER_ADMIN`, `ADMIN`, `EMPLOYEE`).
- **Motor de Turnos y Nómina (CST):** Registro de turnos (`AM`, `PM`, `PARTIDO`, `DESCANSO`) con validación de solapamientos, tope legal de horas extras y cálculo exacto de recargos (HED, HEN, HEDF, HENF, RN, Dominicales/Festivos).
- **Cierre de Quincena Inmutable:** Bloqueo de quincenas (`Q1` y `Q2`) con registro de auditoría (`AuditLog`) para impedir modificaciones posteriores.
- **Reportes Corporativos:** Generación de desprendibles de pago en **PDF** y planillas de trabajo suplementario en **Excel**.
- **Módulo de IA (MVP):** Detección automática de anomalías en turnos y generación de resúmenes ejecutivos quincenales.

### ❌ Out-of-Scope (Lo que NO entra en el MVP)
- **Pasarela de pagos / Facturación automática:** La activación y suspensión de empresas se gestiona manualmente desde el panel `SUPER_ADMIN`.
- **Dispersión bancaria / PILA electrónica:** El sistema liquida y exporta la información contable, sin conexión directa a bancos ni operadores PILA.
- **Apps móviles nativas (iOS/Android):** Interfaz 100% web responsiva (*Mobile-First*).
- **Integración con hardware biométrico:** Registro de turnos directamente en la plataforma web.

---

## 2. Estructura de Carpetas (Layered Architecture)

El proyecto sigue una **Arquitectura en Capas** sobre Next.js App Router para separar la lógica de negocio pura, el acceso a datos y la interfaz de usuario:

```text
src/
├── core/                  # Capa de Dominio (Lógica de negocio pura, sin dependencias de framework)
│   ├── calculations/      # Motor matemático de nómina, recargos, festivos y redondeo contable
│   ├── validations/       # Esquemas estrictos de Zod compartidos entre Backend y Frontend
│   └── types/             # Interfaces y tipos de dominio (Payroll, Tenant, AI)
├── infrastructure/        # Capa de Infraestructura y Persistencia
│   ├── prisma/            # Cliente singleton de Prisma y repositorios con filtro obligatorio companyId
│   ├── ai/                # Clientes y prompts estructurados para el proveedor de IA (Gemini / OpenAI)
│   └── export/            # Generadores de documentos (PDF con jsPDF, Excel con xlsx-js-style)
├── app/                   # Capa de Presentación y Controladores (Next.js App Router)
│   ├── api/               # Route Handlers (Controladores HTTP: validación, auth, respuesta estándar)
│   ├── admin/             # Vistas del Dashboard de Gerente
│   ├── super-admin/       # Vistas del Panel Super Admin
│   └── page.tsx           # Landing / Vista principal
├── components/            # Componentes de UI reutilizables y modales (desacoplados de la lógica de fetch)
└── hooks/                 # Custom Hooks de React (gestión de estado, filtros y consumo de APIs)
```

---

## 3. Modelo de Datos Multi-Tenant (`companyId`)

La plataforma implementa **Row-Level Multi-Tenancy** usando `companyId` como llave foránea obligatoria en todas las entidades operativas:

```text
Company (id, name, nit, isActive, createdAt)
 ├──< Location (id, name, costCenterCode, companyId)
 ├──< User (id, email, password, role, status, companyId)
 ├──< Employee (id, name, documentNumber, role, baseSalary, locationId, companyId)
 ├──< WorkLog (id, employeeId, locationId, date, shiftType, totalPayment, companyId)
 └──< PayrollPeriod (id, year, month, periodType, status, companyId)
```

---

## 4. Contrato de API y Manejo de Errores

Todos los endpoints en `/src/app/api/**` deben responder bajo un contrato JSON uniforme y predecible:

### Formato Estándar de Respuesta
```json
// Respuesta Exitosa
{
  "success": true,
  "data": { ... },
  "error": null
}

// Respuesta de Error
{
  "success": false,
  "data": null,
  "error": "Mensaje descriptivo y seguro para el cliente"
}
```

### Códigos HTTP Obligatorios
| Código | Uso Estándar |
| :--- | :--- |
| **`200 OK`** | Consultas (`GET`), actualizaciones (`PATCH`/`PUT`) y eliminaciones (`DELETE`) exitosas. |
| **`201 Created`** | Creación exitosa de recursos (`POST` de empresa, empleado, turno). |
| **`400 Bad Request`** | Errores de validación de Zod, solapamiento de turnos o infracción de reglas legales (ej. >2h extras diarias). |
| **`403 Forbidden`** | Usuario sin rol suficiente, intento de acceso a datos de otro `companyId`, o modificación en quincena cerrada. |
| **`500 Internal Server Error`** | Fallos inesperados de servidor/BD. **Nunca** exponer `error.message` crudo ni stack traces al cliente; registrar con `console.error` en servidor. |

### 5 Endpoints Críticos (Prioridad de Construcción)
1. `POST /api/companies/register` — Crea `Company`, sede inicial y `ADMIN` en una transacción atómica.
2. `POST /api/auth/[...nextauth]` — Autenticación con bcrypt, validación de PIN para `ADMIN` e inyección de `companyId` en el JWT.
3. `POST /api/employees` — Creación de colaborador validando pertenencia de `locationId` al `companyId`.
4. `POST /api/work-logs` — Registro de turno con validación Zod, bloqueo de quincena cerrada, anti-solapamiento y cálculo en servidor.
5. `GET /api/admin/consolidated` — Consolidado quincenal/mensual filtrado por `companyId`, sede y período.
6. `GET /api/admin/employees-shift-status` — Estado de cumplimiento quincenal por empleado (`year`, `month`, `period=Q1|Q2`, `locationId` opcional). Protegido para `ADMIN` (y `SUPER_ADMIN` con `companyId`), calcula `registeredWorkdays`, `registeredRestDays`, `totalPastDays`, `missingDays` (solo días `<= hoy`), `missingCount` y `status` (`AL_DIA | PENDIENTE | PROXIMA`).

---

## 5. Plan Técnico de Inteligencia Artificial

- **Infraestructura Común (`src/infrastructure/ai/client.ts`):**
  - Soporta **Google Gemini API** (`gemini-2.5-flash`) y **OpenAI** (`gpt-4o-mini`) detrás de una capa común desacoplada de los controladores, con **timeout de 10 segundos** (`AbortController`).
  - Incluye modo **`mock`** determinista automático cuando `AI_MOCK=true` o falta la API Key (`GEMINI_API_KEY` / `OPENAI_API_KEY`), garantizando que ni el build ni el runtime se rompan ni generen costos en desarrollo.
  - **Caché SHA-256 y TTL (`AiAuditCache`):** Ambos módulos almacenan respuestas cacheadas por hash SHA-256 del payload anonimizado con un campo **`expiresAt` (TTL de 30 días)**. Las consultas ignoran automáticamente registros vencidos (`expiresAt > now`). En producción, las filas expiradas de `AiAuditCache` se purgan manualmente (`DELETE FROM "AiAuditCache" WHERE "expiresAt" < NOW()`) o mediante un **cron job** programado (ej. Vercel Cron / pg_cron semanal).
  - **Rate Limiting y Privacidad:** `/api/ai/audit-period` (máx. 5 llamadas/hora/`companyId`, solo `ADMIN` de su propia empresa) y `/api/ai/explain-payslip` (máx. 3 llamadas/día/`employeeId`). Nunca se envían nombres, cédulas, correos ni salarios absolutos al modelo, y las API Keys nunca se exponen al cliente.

### Módulo A — Auditor de Nómina Pre-Cierre (HU-09)
- **Servicio:** `src/infrastructure/ai/auditPayroll.ts` → `auditPayrollPeriod(companyId, year, month, period)`.
- **Endpoint:** `POST /api/ai/audit-period` (protegido por sesión, restringido a roles `ADMIN` y `SUPER_ADMIN`, body validado con Zod).
- **Flujo y Optimización de Costos:**
  1. El backend consulta los turnos del período (`Q1`, `Q2` o `ALL`) y construye un **JSON resumido por empleado** (no turnos crudos): totales de horas trabajadas, horas extras, nocturnas, festivas/dominicales, número de turnos, días consecutivos sin descanso y cambios de sede.
  2. Se envía a la IA con **Structured Outputs (JSON Schema)** exigiendo un arreglo de alertas validadas con Zod:
     ```json
     {
       "success": true,
       "data": [
         {
           "severity": "HIGH",
           "type": "OVERTIME_ANOMALY",
           "employeeName": "Milton Daniel Escamilla",
           "description": "Acumula 14h extras en la quincena, superando el promedio del equipo.",
           "suggestion": "Verificar autorizaciones de horas extras antes de cerrar la quincena."
         }
       ]
     }
     ```
  3. Niveles de severidad: `LOW | MEDIUM | HIGH | CRITICAL`.
  4. En el Dashboard del Gerente (`/admin`), el botón **"🤖 Auditar Nómina con IA"** ejecuta el análisis y renderiza tarjetas visuales codificadas por color de severidad antes del cierre de quincena.

### Módulo B — Explicador de Desprendibles (HU-11)
- **Servicio:** `src/infrastructure/ai/explainPayslip.ts` → `explainPayslip(employeeId, year, month, period)`.
- **Endpoint:** `POST /api/ai/explain-payslip` (protegido por sesión).
  - **Control de acceso estricto:** si el usuario tiene rol `EMPLOYEE`, el backend valida obligatoriamente que `employeeId === session.user.employeeId` (devolviendo `403 Forbidden` si intenta consultar otro empleado). Los roles `ADMIN` y `SUPER_ADMIN` pueden consultar cualquier colaborador.
- **Flujo:**
  1. El backend calcula/obtiene el desglose determinista del desprendible del período: **Básico**, **IBC (Base de Salud y Pensión)**, **Deducciones (Salud 4% + Pensión 4%)**, **Auxilio de Transporte**, **Recargos (Nocturno, Festivo, Extras)** y **Neto a Pagar**.
  2. La IA recibe únicamente el desglose numérico y devuelve un párrafo claro en español explicando en lenguaje sencillo por qué recibió ese monto neto y qué significa cada concepto (IBC, deducciones legales, auxilio de transporte, recargos).
  3. En el modal del desprendible (`PaySlipModal.tsx`), el botón **"🧠 Explicar mi desprendible"** muestra la explicación directamente junto al botón de descarga de PDF.

---

## 6. Guía para Frontends: 4 Vistas Principales

1. **Landing Page de Nomiflex (`/`):** Propuesta de valor comercial, beneficios para gimnasios, planes y acceso a Login / Registro de Empresa.
2. **Dashboard Super Admin (`/super-admin`):** Gestión global de empresas (`Company`), activación/suspensión de tenants y métricas agregadas del SaaS.
3. **Dashboard Gerente (`/admin`):** Filtros por sede, mes y quincena; tabla consolidada con detalle diario expandible; barra de cierre de quincena; panel de alertas IA; acceso directo **"Ver estado de turnos por empleado"** hacia `/` y exportación a **PDF** y **Excel**.
4. **Vista de Supervisión y Registro (`/`):**
   - **Rol `ADMIN`:** Formulario de registro (`WorkLogForm`) arriba y panel centrado en colaboradores (`EmployeeFortnightStatusPanel`) abajo, filtrado por mes, quincena (`Q1`/`Q2`), sede y búsqueda, mostrando días faltantes y un modal calendario (`EmployeeFortnightDetailModal`) para registro rápido en días faltantes o edición/eliminación de turnos abiertos.
   - **Rol `EMPLOYEE`:** Flujo *mobile-first* para registro diario de turnos, historial personal (`WorkLogTable`) y descarga de desprendible PDF.

---

## 7. Testing y Calidad

- **Stack de Pruebas:** **Vitest** como runner principal, **Supertest** para pruebas de integración en APIs y **React Testing Library** para componentes de UI.
- **Responsabilidad Backend:** Testear los Route Handlers críticos (creación de turnos, rechazo en quincena cerrada, bloqueo por solapamiento, aislamiento por `companyId`) y el 100% de las funciones matemáticas en `/src/core/calculations`.
- **Responsabilidad Frontend:** Testear formularios con validación Zod, renderizado de tablas consolidadas y cálculos visuales de subtotales.
- **Regla de CI/CD:** Ningún PR puede fusionarse a `develop` si `npm run test` o `npm run build` fallan.

---

## 8. Seguridad y Middleware

- **Protección de Rutas (`src/middleware.ts`):** Intercepta todas las rutas privadas (`/admin`, `/super-admin`, `/api/admin/**`, `/api/work-logs/**`) verificando el token JWT y el rol requerido antes de ejecutar la ruta.
- **Rate Limiting:** Limitación de peticiones por IP en `/api/auth/**` y `/api/register` (máximo 5 intentos por minuto) para mitigar ataques de fuerza bruta sobre contraseñas y PIN.
- **Aislamiento Estricto Multi-Tenant:** Toda consulta en Prisma (`findMany`, `findFirst`, `update`, `delete`) debe incluir explícitamente `where: { companyId: session.user.companyId }`. Nunca confiar en un `companyId` enviado desde el body o query params del cliente sin validarlo contra la sesión.

---

## 9. Gestión de Sedes (`Location`) y Backlog

### Historia de Usuario
- **HU-16:** Como Administrador de Empresa, quiero crear, editar y desactivar mis sedes con su centro de costos para mantener actualizada la estructura operativa sin depender de un programador.

### Endpoints Multi-Tenant (`/api/locations`)
- **`GET /api/locations`:** Filtra estrictamente por `session.user.companyId` (`403` si falta `companyId`). Para `ADMIN` devuelve todas las sedes con conteo de empleados activos y turnos de la quincena actual (acepta `?activeOnly=true`); para `EMPLOYEE` devuelve únicamente las sedes activas.
- **`POST /api/locations`:** Crea una sede (`name`, `costCenterCode`) validada con Zod y unicidad compuesta `@@unique([companyId, name])` y `@@unique([companyId, costCenterCode])` (`409` si hay duplicado). Solo `ADMIN`. Devuelve `201`.
- **`PATCH /api/locations/[id]`:** Edita `name`, `costCenterCode` o `isActive`. Verifica pertenencia a `session.user.companyId` (`403` si es ajena). Solo `ADMIN`.
- **`DELETE /api/locations/[id]`:** Bloquea con `409 Conflict` si tiene `Employee` o `WorkLog` asociados (sugiriendo desactivar); elimina solo si está vacía y no es la última sede activa. Solo `ADMIN`.

### Reglas de Negocio
1. **Protección de última sede activa:** Un `ADMIN` no puede desactivar ni eliminar la última sede activa de su empresa (`400 Bad Request`).
2. **Desactivación segura (auditoría):** Al desactivar una sede (`isActive = false`), no aparece en los selectores de sedes activas (`WorkLogForm`, `NewEmployeeModal`, `EditEmployeeModal` y `EmployeeFortnightStatusPanel`) y `WorkLogForm` bloquea el registro con un aviso si la sede asignada al colaborador fue desactivada; los registros históricos permanecen intactos en BD para auditoría.
3. **Modelo de Centro de Costos (`costCenterCode`):** En el MVP, el centro de costos **no es un catálogo separado**; es un atributo alfanumérico (`String`) único por sede dentro de cada empresa (`@@unique([companyId, costCenterCode])`), normalizado como texto para preservar ceros a la izquierda (ej. `"046"`, `"085"`). Si en una fase posterior varias sedes necesitaran compartir un mismo centro de costos contable, se extraerá a una tabla `CostCenter`.
4. **Decisión MVP para `SUPER_ADMIN`:** Para mantener el aislamiento del MVP simple y sin mutaciones cruzadas accidentales, los endpoints de `/api/locations` y la vista `/admin/locations` bloquean el acceso a `SUPER_ADMIN` con `403 Forbidden` (y redirigen en UI), reservando la gestión operativa de sucursales exclusivamente al `ADMIN` de cada empresa.

### Deuda Técnica Conocida
- **Tenant legacy (`companyId = "default"`):** Las 4 sedes legacy de Action Fitness y el admin actual usan `companyId = 'default'`. Cuando se implemente el onboarding real (HU-01), se debe migrar a UUID real de `Company` antes de exponer el SaaS a nuevos clientes.
- **Actualización de dependencias en `package.json`:** La actualización a Next.js `16.5.1`, React `19.3.1`, Prisma `7.10.1` (`@prisma/adapter-pg`), Tailwind CSS `4.3.5`, TypeScript `6.0.2` y Vitest `5.1.2` proviene de la sincronización con la rama oficial del equipo `origin/frontend` (`chore: actualizar dependencias` + nuevo diseño visual, Landing Page y `/dashboard`), complementada con `@testing-library/react`, `@testing-library/jest-dom` y `jsdom` para pruebas automatizadas de UI.

---

## 10. Guía de GitFlow

El equipo trabaja bajo un flujo ordenado de ramas para proteger producción:

1. **Ramas Principales:**
   - `main`: Código estable en producción. Prohibido hacer push directo.
   - `develop`: Rama de integración continua donde convergen las nuevas funcionalidades.
2. **Ramas de Trabajo:**
   - Crear siempre desde `develop` usando prefijos claros:
     - `feature/nombre-corto` (ej. `feature/ai-anomaly-alerts`)
     - `fix/nombre-corto` (ej. `fix/excel-subtotal`)
     - `docs/nombre-corto`
3. **Commits Semánticos (Conventional Commits):**
   - `feat:` nueva funcionalidad | `fix:` corrección de bug | `refactor:` mejora interna | `test:` pruebas | `docs:` documentación.
4. **Pull Requests (PR):**
   - Toda rama `feature/*` o `fix/*` se integra a `develop` mediante Pull Request con revisión de al menos 1 compañero y `npm run test` + `npm run build` en verde.
