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

---

## 5. Plan Técnico de Inteligencia Artificial

- **Proveedor:** **Google Gemini API** (`gemini-2.5-flash` por baja latencia y costo eficiente en análisis estructurado JSON) o **OpenAI** (`gpt-4o-mini`) encapsulado detrás de `/src/infrastructure/ai/` para permitir intercambio sin afectar los controladores.
- **Endpoint Principal:** `POST /api/ai/analyze` (protegido para rol `ADMIN` y filtrado por `companyId`).
- **Flujo de Contexto y Detección de Anomalías:**
  1. El backend consulta en Prisma los `WorkLog` de la quincena activa del `companyId` (anonimizando datos sensibles innecesarios como contraseñas o correos).
  2. Se construye un payload resumido por colaborador: horas totales, horas extras acumuladas, turnos consecutivos sin descanso, cambios bruscos de sede y costo total.
  3. Se envía un *System Prompt* estricto con las reglas del CST colombiano exigiendo salida en **JSON estructurado** (`{ anomalies: [...], executiveSummary: string, recommendations: [...] }`).
  4. El frontend renderiza las alertas en el Dashboard del Gerente antes del cierre de quincena.

---

## 6. Guía para Frontends: 4 Vistas Principales

1. **Landing Page de Nomiflex (`/`):** Propuesta de valor comercial, beneficios para gimnasios, planes y acceso a Login / Registro de Empresa.
2. **Dashboard Super Admin (`/super-admin`):** Gestión global de empresas (`Company`), activación/suspensión de tenants y métricas agregadas del SaaS.
3. **Dashboard Gerente (`/admin`):** Filtros por sede, mes y quincena; tabla consolidada con detalle diario expandible; barra de cierre de quincena; panel de alertas IA; y exportación a **PDF** y **Excel**.
4. **Vista Empleado (`/registro`):** Flujo *mobile-first* para registro diario de turnos, historial del período y descarga de desprendible PDF.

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

## 9. Guía de GitFlow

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
