# 📐 Arquitectura y Alcance del MVP — Nomiflex

Documento técnico de referencia para el equipo de desarrollo de **Nomiflex** (SaaS Multi-Empresa de Nómina y Control de Turnos para Gimnasios).

---

## 1. Alcance del MVP

Para garantizar entregas rápidas y evitar que el proyecto crezca fuera de control (*scope creep*), el alcance queda estrictamente delimitado así:

### ✅ Lo que SÍ vamos a hacer
- **Multi-Tenancy lógico:** Registro de empresas (`Company`), creación de sedes (`Location`) por empresa y aislamiento estricto de datos mediante `companyId`.
- **Gestión de Personal y Roles:** Creación de colaboradores (`Employee`) con salario base, cargo y sede, además de autenticación con roles (`SUPER_ADMIN`, `ADMIN`, `EMPLOYEE`).
- **Registro y Cálculo de Turnos:** Registro de turnos (`AM`, `PM`, `PARTIDO`, `DESCANSO`) con validación de solapamientos, límite legal de horas extras y cálculo automático según el CST colombiano (HED, HEN, HEDF, HENF, RN, Dominicales/Festivos).
- **Cierre de Quincena Inmutable:** Bloqueo de quincenas (`Q1` y `Q2`) con auditoría (`AuditLog`) para impedir modificaciones posteriores.
- **Reportes y Exportación:** Generación de desprendibles de pago en **PDF** y planilla de trabajo suplementario en **Excel**.
- **Módulo de IA (MVP):** Alertas automáticas de anomalías en turnos y resumen ejecutivo de nómina quincenal.

### ❌ Lo que NO vamos a hacer en el MVP
- **Pasarela de pagos / Facturación SaaS automática:** No integraremos Stripe/Wompi/MercadoPago en esta fase; la activación de empresas se gestiona desde Super Admin.
- **Dispersión bancaria / PILA electrónica:** No nos conectaremos a bancos ni operadores de seguridad social; el sistema liquida y exporta los valores para contabilidad.
- **App móvil nativa (iOS/Android):** Todo el acceso será vía web responsiva (*Mobile-First* con Tailwind CSS).
- **Biometría / Hardware de huellas:** Los turnos se registran en la plataforma web, sin integración con relojes biométricos físicos.

---

## 2. Modelo de Datos Multi-Tenant (`companyId`)

La arquitectura multi-empresa se basa en **aislamiento por fila (Row-Level Multi-Tenancy)** usando `companyId` como llave foránea obligatoria en las entidades principales:

```text
Company (id, name, nit, isActive, createdAt)
 ├──< Location (id, name, costCenterCode, companyId)
 ├──< User (id, email, password, role, status, companyId)
 ├──< Employee (id, name, documentNumber, role, baseSalary, locationId, companyId)
 ├──< WorkLog (id, employeeId, locationId, date, shiftType, totalPayment, companyId)
 └──< PayrollPeriod (id, year, month, periodType, status, companyId)
```

### Regla de Oro de Seguridad
- Toda sesión autenticada (`session.user`) debe portar `companyId` (excepto `SUPER_ADMIN` que puede listar todas las empresas).
- **Ninguna consulta de Prisma** (`findMany`, `findFirst`, `create`, `update`, `delete`) en rutas de negocio puede ejecutarse sin filtrar por `companyId: session.user.companyId`. Esto garantiza que una empresa jamás pueda leer o modificar turnos, empleados o sedes de otra empresa.

---

## 3. Guía para Backends: 5 Endpoints Críticos

El equipo de Backend debe priorizar la construcción y validación (con **Zod**) de estos 5 endpoints en orden:

1. **`POST /api/companies/register` (Registro de Empresa):**
   - Crea la `Company`, la primera `Location` (sede principal) y el usuario `ADMIN` inicial dentro de una transacción de Prisma (`prisma.$transaction`).
2. **`POST /api/auth/[...nextauth]` (Login):**
   - Autentica con `email` y `password` (bcrypt), valida `PIN` para administradores y adjunta `role`, `companyId` y `employeeId` al token JWT y a la sesión.
3. **`POST /api/employees` (Crear Empleado):**
   - Valida datos con Zod, verifica que la `locationId` pertenezca al `companyId` de la sesión y registra al colaborador con su salario base.
4. **`POST /api/work-logs` (Registrar Turno):**
   - Valida con Zod, verifica que la quincena no esté cerrada (`PayrollPeriod`), comprueba que no haya solapamiento de horarios en el mismo día, calcula horas/recargos en el servidor y guarda el `WorkLog` asociado al `companyId`.
5. **`GET /api/admin/consolidated` (Obtener Consolidado):**
   - Recibe `year`, `month`, `period` (`Q1`, `Q2`, `ALL`) y `locationId`. Filtra estrictamente por `companyId` y retorna los empleados con sus turnos y totales calculados para el dashboard.

---

## 4. Guía para Frontends: 4 Vistas Principales

El equipo de Frontend debe estructurar la interfaz en estas 4 vistas clave:

1. **Landing Page de Nomiflex (`/` o `/landing`):**
   - Página comercial con propuesta de valor, beneficios para gimnasios, planes y botones de **Iniciar Sesión** y **Registrar Empresa**.
2. **Dashboard Super Admin (`/super-admin`):**
   - Panel exclusivo para `SUPER_ADMIN` con listado de empresas registradas (`Company`), estado de suscripción (activar/suspender) y métricas globales del SaaS.
3. **Dashboard Gerente (`/admin`):**
   - Panel principal de cada empresa (`ADMIN`): filtros por sede, mes y quincena, tabla consolidada con detalle diario expandible, barra de cierre de quincena, alertas de IA y botones de descarga de **PDF** y **Excel**.
4. **Vista Empleado (`/registro` o `/` autenticado como `EMPLOYEE`):**
   - Interfaz simple y *mobile-first* para que el colaborador registre su turno diario, consulte sus turnos del mes y descargue su desprendible de pago.

---

## 5. Justificación Tecnológica

- **Next.js (App Router):** Permite unificar Frontend (React Server/Client Components) y Backend (Route Handlers en `/api/*`) en un solo repositorio TypeScript, reduciendo la fricción entre equipos y facilitando el despliegue continuo en Vercel.
- **Prisma ORM:** Ofrece tipado estricto de extremo a extremo (*end-to-end type safety*) desde la base de datos hasta las respuestas de la API, migraciones declarativas (`schema.prisma`) y transacciones seguras para operaciones críticas de nómina.
- **PostgreSQL (Neon):** Base de datos relacional robusta, ideal para integridad financiera (llaves foráneas, índices compuestos, restricciones `@@unique` contra doble registro) y escalabilidad *serverless*.
