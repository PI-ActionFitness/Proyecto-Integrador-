> **Migración documental (2026-12-17):** contenido trasladado desde `nomiflex-docs /nomiflex-cerebro-docs/Reglas-de-negocio-Nomiflex.md`. La fecha y referencia de verificación del documento original se conservan como contexto histórico; no considerar sus métricas ni su estado como revalidados contra el HEAD actual. Consultar [estado actual](../status/current-status.md) y reauditar antes de tomar decisiones de implementación.

# DOCUMENTO DE ESPECIFICACIÓN DE REQUISITOS DE SOFTWARE (SRS)
## Proyecto: Nomiflex — SaaS Multitenant de Nómina y Turnos para Gimnasios
**Versión:** 1.2  
**Fecha:** 2026-12-17 (revisión de alineación con el estado actual)  
**Equipo:** Scrum Master, Product Owner, 2 Frontend, 2 Backend  

> **Nota de estado (2026-12-17, rama `frontend` @ `53fb943`, árbol limpio):** este SRS describe el producto objetivo (SaaS multitenant). La implementación actual en `nomina-action-fitness` es una aplicación funcional **single-tenant dedicada a Action Fitness** (0 usos de `any`, 113 tests, lint 0 errores/22 warnings): el gimnasio activo sale de `CURRENT_TENANT` (`src/lib/tenant.ts`) y todavía no existen `Company`/`Organization` ni aislamiento por `tenantId`. El plan para llegar a multitenancy es la Etapa 5 de `docs/baseline/2026-12-16-auditoria-baseline.md`; los pendientes inmediatos están en `docs/ESTADO-ACTUAL.md`. Las funcionalidades y reglas ya implementadas se resumen en §4.1.

> **Revalidación de implementación:** para el estado del código, usar [estado actual](../status/current-status.md) y [auditoría API y seguridad](../audits/backend/2026-12-17-api-security-review.md), contrastados con `frontend @ 7ee22d7`. Las métricas y referencias de commit incluidas en la nota heredada de arriba corresponden a un corte anterior y no se han reejecutado.

---

## 1. INTRODUCCIÓN

### 1.1 Propósito
Este documento define de manera formal, verificable y no ambigua los requisitos funcionales y no funcionales del sistema **Nomiflex**, una plataforma SaaS (Software as a Service) multitenant orientada a la gestión de turnos, control de personal y liquidación de nómina para gimnasios en Colombia (conforme al Código Sustantivo del Trabajo - CST).

### 1.2 Alcance del Producto
Nomiflex permite que múltiples empresas (gimnasios o cadenas de sedes) se registren de forma autónoma y operen en un entorno aislado (*tenant*). El sistema cubre:
- Registro y aprovisionamiento de empresas (*Tenants*).
- Gestión de sedes con centros de costos.
- Administración de colaboradores y roles (COACH, COACH_PRO, ASEADOR, ASESOR).
- Registro y validación de turnos diarios (AM, PM, PARTIDO, INTERMEDIO, DESCANSO).
- Cálculo automático de nómina, recargos nocturnos, horas extras y festivos.
- Cierre quincenal inmutable y auditoría contable.
- Dashboards gerenciales, exportación a Excel/PDF y módulo complementario de IA.

### 1.3 Definiciones y Acrónimos
- **Tenant (Empresa):** Gimnasio o cadena cliente con datos completamente aislados.
- **CST:** Código Sustantivo del Trabajo (normativa laboral colombiana).
- **HED / HEN / HEDF / HENF:** Hora extra diurna, nocturna, diurna festiva y nocturna festiva.
- **Quincena (Q1/Q2):** Período de liquidación del 01 al 15 (Q1) y del 16 al último día del mes (Q2).
- **IBC:** Ingreso Base de Cotización (Ley 100 de 1993).
- **MVP:** Producto Mínimo Viable.
- **SaaS:** Software como Servicio.

---

## 2. DESCRIPCIÓN GENERAL

### 2.1 Perspectiva del Producto
Aplicación web full-stack construida sobre **Next.js 16.5 (App Router), React 19.3, TypeScript 6 (strict), Tailwind CSS 4, Prisma ORM 7.10 y PostgreSQL** (Supabase/Neon, con `@prisma/adapter-pg`), autenticación **NextAuth 4** (JWT) y despliegue en **Vercel**. El objetivo de arquitectura es multitenant con **base de datos única y esquema compartido** (*Single DB, Shared Schema*), donde cada registro operativo quede vinculado a su organización (`organizationId`/`tenantId`) y protegido con RLS (propuesta sujeta a ADR en Etapa 5).

### 2.2 Clases de Usuarios y Roles
1. **Super Admin (SaaS):** Administra las empresas registradas y configuraciones globales; requiere autenticación reforzada con PIN de seguridad. *(Objetivo; hoy existe `ADMIN` con PIN, no `SUPER_ADMIN`.)*
2. **Administrador de Empresa / Gerente de Nómina:** Dueño o gerente del gimnasio; gestiona sedes, colaboradores, turnos, cierres y reportes de su *tenant*. *(Implementado como rol `ADMIN` de la instancia Action Fitness.)*
3. **Colaborador / Empleado:** Coach, aseador o asesor; consulta y registra sus propios turnos y desprendibles. *(Implementado como `EMPLOYEE`; en esta fase solo se habilitan `COACH` y `COACH_PRO`.)*

### 2.3 Restricciones
- **Técnicas:** Uso obligatorio de Next.js 16 (App Router), TypeScript estricto, Prisma 7, PostgreSQL, NextAuth 4 y despliegue en Vercel; migraciones versionadas y CI obligatorio.
- **Legales:** Cálculos de recargos y horas extras sujetos al CST colombiano (jornada diurna/nocturna, dominicales y festivos) y a los parámetros anuales vigentes (SMMLV, auxilio de transporte, Ley 2101 y Ley 2466 de 2025).
- **Temporales:** Desarrollo concentrado en 3 semanas (1 semana de arquitectura, 1 semana de desarrollo MVP, 1 semana de QA/pitches).

---

## 3. REQUISITOS ESPECÍFICOS

> **Convención de prioridad (MoSCoW):**  
> **M (Must):** Obligatorio para el MVP / entrega.  
> **S (Should):** Importante, deseable si el tiempo lo permite.  
> **C (Could):** Complementario / Fase 2.

### 3.1 Requisitos Funcionales (RF)

#### Módulo 1: Multitenancy y Registro SaaS
| ID | Requisito | Prioridad | Criterio de Verificación |
|---|---|---|---|
| **RF-01** | El sistema debe permitir el registro autónomo de una nueva empresa (Tenant) capturando nombre, NIT, correo del administrador y datos fiscales. | M | Al enviar el formulario, se crea el registro `Tenant` y un usuario `ADMIN` asociado. *(Pendiente: Etapa 5.)* |
| **RF-02** | El sistema debe aislar todos los datos (usuarios, empleados, sedes, turnos, períodos) por `tenantId`. | M | Una consulta de un usuario del Gimnasio A nunca devuelve registros del Gimnasio B. *(Hoy single-tenant; pendiente E5.)* |
| **RF-03** | El Super Admin debe poder listar y administrar las empresas registradas en la plataforma. | S | Panel global muestra conteo y estado de los tenants. *(Pendiente; hay esbozo en `develop`.)* |

#### Módulo 2: Autenticación, Roles y Seguridad
| ID | Requisito | Prioridad | Criterio de Verificación |
|---|---|---|---|
| **RF-04** | El sistema debe autenticar usuarios mediante correo o cédula y contraseña cifrada (bcrypt) usando NextAuth, inyectando `role` y `employeeId` en la sesión. | M | Login exitoso devuelve JWT con `role` y `employeeId`. ✅ Implementado. |
| **RF-05** | El acceso a rutas `/admin` debe restringirse exclusivamente al rol `ADMIN`; un `EMPLOYEE` debe ser redirigido. | M | Intento de acceso de empleado a `/admin` devuelve redirección / 403. ✅ Implementado (`proxy.ts` + páginas). |
| **RF-06** | El Super Admin / Administrador debe contar con validación de PIN de seguridad adicional (almacenado con hash). | S | Solicitud de PIN correcto permite acceso. 🟡 Implementado para `ADMIN`; pendiente Super Admin y eliminar PIN por defecto (E1.1). |
| **RF-07** | Los usuarios deben poder cambiar su contraseña validando la contraseña actual. | M | Endpoint `/api/auth/change-password` rechaza contraseña actual inválida. ✅ Implementado. |
| **RF-08** | El administrador debe poder aprobar usuarios pendientes (`PENDING` → `ACTIVE`) y restablecer contraseñas a su número de cédula. | M | Usuario pasa a `ACTIVE` y puede iniciar sesión con su documento. 🟡 Implementado (con deuda de seguridad C6/E1.3). |

#### Módulo 3: Sedes y Colaboradores
| ID | Requisito | Prioridad | Criterio de Verificación |
|---|---|---|---|
| **RF-09** | El administrador debe poder crear, editar y listar sedes (`Location`) con nombre y código de centro de costos. | M | CRUD de sedes filtrado por `tenantId`. 🟡 Parcial: existen las 4 sedes oficiales y su listado GET; sin CRUD ni tenant. |
| **RF-10** | El administrador debe poder crear y editar colaboradores con nombre, número de documento, rol, salario base, sede y estado activo/inactivo. | M | Validación de cédula única dentro del tenant y salario > 0. 🟡 Implementado salvo unicidad de cédula (E1.5). |
| **RF-11** | El sistema debe permitir la carga masiva de empleados mediante archivo Excel (`.xlsx`), creando empleados y usuarios activos con contraseña inicial = cédula. | S | Carga de plantilla procesa filas válidas y reporta errores por fila. ✅ Implementado. |

#### Módulo 4: Gestión de Turnos (WorkLog)
| ID | Requisito | Prioridad | Criterio de Verificación |
|---|---|---|---|
| **RF-12** | El sistema debe permitir registrar turnos diarios indicando fecha, sede, tipo de turno (`AM`, `PM`, `PARTIDO`, `INTERMEDIO`, `DESCANSO`), bloques horarios y autorizador. | M | Registro persiste en `WorkLog` con `hoursWorked`. ✅ Implementado. |
| **RF-13** | El sistema debe impedir solapamientos de turnos para un mismo empleado en la misma fecha/hora. | M | Restricción única / validación de negocio bloquea duplicados. ✅ Implementado en POST (pendiente paridad en PUT, E2.3). |
| **RF-14** | El sistema debe identificar automáticamente dominicales y festivos colombianos (incluyendo hora que cruza a día festivo). | M | Turno en festivo o que termina en festivo activa bandera `isHoliday`/cálculo festivo. ✅ Implementado en POST y cálculo. |
| **RF-15** | Los turnos deben registrar trazabilidad de quién autoriza y qué usuario los creó/modificó (`updatedBy`). | M | Campo `updatedBy` almacena correo del usuario de sesión. ✅ Implementado. |

#### Módulo 5: Motor de Cálculo de Nómina y Cierre
| ID | Requisito | Prioridad | Criterio de Verificación |
|---|---|---|---|
| **RF-16** | El motor de cálculo debe liquidar horas ordinarias diurnas/nocturnas, recargos nocturnos, HED, HEN, HEDF, HENF y festivos según CST. | M | Pruebas unitarias (Vitest) validan montos al centavo para casos borde. 🟡 Motor y 113 tests; E2.2 analizado: las dos liquidaciones UI difieren (tabla duplica horas ordinarias de salario fijo; desprendible omite extras); pendiente decisión de fórmula y fuente única en servidor. |
| **RF-17** | El administrador debe poder consultar el consolidado mensual y quincenal filtrado por mes, año, quincena y sede. | M | API `/api/admin/consolidated` retorna métricas correctas por empleado. ✅ Implementado. |
| **RF-18** | El administrador debe poder cerrar una quincena (`EN_CURSO` → `CERRADA`), bloqueando la edición de sus turnos y guardando snapshot de totales. | M | Turnos quedan con `isClosed = true` y registro en `PayrollPeriod`. 🟡 Implementado; pendiente transacción y auditoría (E2.6). |
| **RF-19** | El administrador debe poder marcar una quincena cerrada como `PAGADA`, volviéndola inmutable (no reabrible). | S | Intento de reapertura de período `PAGADA` devuelve error 400. ✅ Implementado (dos endpoints de pago a unificar). |
| **RF-20** | El administrador debe poder reabrir una quincena en estado `CERRADA` (antes de `PAGADA`) dejando auditoría de reapertura. | S | Estado regresa a `EN_CURSO` y guarda `reopenedByEmail`/`reopenedAt`. ✅ Implementado (auditoría en `PayrollPeriod`, falta `AuditLog`). |

#### Módulo 6: Dashboard, Reportes y Exportaciones
| ID | Requisito | Prioridad | Criterio de Verificación |
|---|---|---|---|
| **RF-21** | El sistema debe mostrar un dashboard gerencial con KPIs (nómina total, colaboradores activos, solicitudes pendientes) y gráficas con Recharts. | M | Panel renderiza datos filtrados por sede y rol. ✅ Implementado (filtro por tenant pendiente de Etapa 5). |
| **RF-22** | El sistema debe permitir exportar la planilla de turnos y nómina a Excel con estilos y totales. | M | Descarga `.xlsx` contiene solo registros permitidos al usuario. ✅ Implementado. |
| **RF-23** | El sistema debe generar desprendibles de pago en PDF por colaborador con desglose de conceptos. | S | Botón PDF genera archivo válido con datos del colaborador. ✅ Implementado en cliente. |

#### Módulo 7: Auditoría y Notificaciones
| ID | Requisito | Prioridad | Criterio de Verificación |
|---|---|---|---|
| **RF-24** | Toda modificación crítica (empleado, turno, cierre/reapertura) debe registrarse en `AuditLog` con valores anteriores y nuevos. | M | Registro en tabla `AuditLog` con `action`, `resource`, `oldValues`, `newValues`. 🟡 Parcial: empleados y turnos sí; cierres/reaperturas/pagos no (E2.6). |
| **RF-25** | El sistema debe gestionar solicitudes pendientes de aprobación de usuarios y mostrar contador en el panel. | M | Contador refleja usuarios `PENDING`. ✅ Implementado. |

#### Módulo 8: Inteligencia Artificial (Fase complementaria)
| ID | Requisito | Prioridad | Criterio de Verificación |
|---|---|---|---|
| **RF-26** | El sistema debe generar alertas cuando detecte anomalías en turnos (exceso de horas, duplicados o patrones inusuales). | C | Alerta visible antes del cierre quincenal. ❌ No implementado en `frontend` (existe trabajo sin integrar en `develop`). |
| **RF-27** | El sistema debe generar resúmenes ejecutivos quincenales de nómina asistidos por IA. | C | Resumen descargable/visible en dashboard. ❌ No implementado. |
| **RF-28** | El sistema debe ofrecer un asistente en lenguaje natural para consultas de nómina/CST. | C | Respuesta coherente basada en datos del tenant. ❌ No implementado. |

---

### 3.2 Requisitos No Funcionales (RNF)

| ID | Categoría | Requisito | Criterio de Verificación |
|---|---|---|---|
| **RNF-01** | **Seguridad (Aislamiento)** | Toda consulta a base de datos debe filtrar obligatoriamente por `tenantId`; ninguna API puede exponer datos cruzados entre gimnasios. | Pruebas cruzadas con dos tenants en QA. *(Pendiente de Etapa 5; hoy single-tenant.)* |
| **RNF-02** | **Seguridad (Credenciales)** | Contraseñas y PIN deben almacenarse con hash `bcrypt` (salt rounds ≥ 10); nunca en texto plano. | Inspección de base de datos y código. ✅ Implementado (eliminar credenciales por defecto: E1.1). |
| **RNF-03** | **Seguridad (Sesión)** | Las rutas API y páginas privadas deben validar sesión activa y rol mediante NextAuth. | Peticiones sin token reciben 401/403. 🟡 Implementado; pendiente revalidar estado/rol en JWT (C2). |
| **RNF-04** | **Rendimiento** | Las consultas del consolidado mensual y dashboard deben responder en < 2 segundos con hasta 50 empleados y 1.000 turnos. | Medición en entorno de pruebas / Vercel. |
| **RNF-05** | **Integridad de Datos** | Operaciones críticas (crear tenant + admin, cierre de quincena, edición de empleado/usuario) deben ejecutarse en transacciones atómicas de Prisma. | Rollback verificado ante fallo simulado. 🟡 Algunas operaciones usan transacción; cierre/pago aún no (E2.6). |
| **RNF-06** | **Confiabilidad (Backups)** | El sistema debe contar con scripts de respaldo y restauración de PostgreSQL (`pg_dump`/`psql`). | Ejecución exitosa de scripts `backup` y `restore`. ✅ Scripts `.sh` y `.ps1`; `reset-demo` protegido. |
| **RNF-07** | **Usabilidad** | La interfaz debe ser responsiva (móvil/escritorio) y utilizar un diseño consistente con Tailwind CSS (paleta Nomiflex/Action Fitness, temas claro y oscuro). | Revisión visual en 390, 768, 1100 y 1440 px sin desbordamiento horizontal. 🟡 Rediseño aplicado; pendientes E4.1/E4.3. |
| **RNF-08** | **Mantenibilidad** | El código debe usar TypeScript estricto, separación de componentes/hooks y validación con Zod. | `next build`, `npm run typecheck` y `npm run lint` sin errores. ✅ (22 warnings de lint al 2026-12-17; Zod aún parcial en API). |
| **RNF-09** | **Testabilidad** | Las funciones puras de cálculo de nómina deben tener pruebas automatizadas con Vitest. | Suite `npm test` en verde. ✅ 14 archivos / 113 tests; ampliar a endpoints críticos. |
| **RNF-10** | **Portabilidad / Despliegue** | La aplicación debe desplegarse en Vercel con base de datos PostgreSQL administrada y variables de entorno documentadas (`.env.example`). | URL pública operativa y build de producción exitoso. |
| **RNF-11** | **Escalabilidad** | El modelo de datos debe soportar crecimiento horizontal de tenants sin cambios de esquema por cada nuevo gimnasio. | Alta de múltiples tenants sin migraciones manuales. *(Pendiente de Etapa 5.)* |
| **RNF-12** | **Trazabilidad y Auditoría** | Las acciones administrativas deben conservar registro histórico inmutable en `AuditLog`. | Consulta a `AuditLog` muestra registros con fecha, usuario y recurso. 🟡 Parcial (faltan cierres/pagos). |

---

### 3.3 Interfaces Externas

- **Interfaz de Usuario (UI):** aplicación web SSR/SPA en Next.js 16 con vistas de Landing, Login, Registro, Dashboard de colaborador, Panel gerencial (`/admin`), Nómina quincenal y Perfil 360.
- **Interfaz de API:** rutas REST internas bajo `/api/*` (17 route handlers JSON), protegidas por sesión NextAuth y `src/proxy.ts`.
- **Interfaz de Base de Datos:** PostgreSQL gestionado vía Prisma 7 con `@prisma/adapter-pg`.
- **Servicios de Exportación:** generación local de archivos `.xlsx` (`xlsx-js-style`) y `.pdf` (`jspdf` + `jspdf-autotable`).

---

## 4. REGLAS DE NEGOCIO CRÍTICAS

1. **Aislamiento por Tenant (objetivo):** ningún empleado, sede, turno o período puede existir sin un `tenantId` válido. *(Hoy single-tenant Action Fitness con `CURRENT_TENANT`; se implementa en Etapa 5.)*
2. **Inmutabilidad de Pago:** una quincena en estado `PAGADA` no puede reabrirse ni modificarse; una `CERRADA` bloquea crear/editar/borrar turnos con HTTP `403`.
3. **Cálculo CST:** la liquidación discrimina horas diurnas, nocturnas, extras y festivos/dominicales.
4. **Documento Único (objetivo):** el número de documento del colaborador no puede repetirse dentro del mismo tenant. *(Pendiente de restricción única, E1.5.)*

### 4.1 Reglas vigentes implementadas (2026-12-17)

- **Jornada y divisor:** jornada ordinaria de 8 horas/día; divisor mensual `210` horas (Ley 2101, 42 h/semana). Hora ordinaria = `salario / 210` redondeada a 4 decimales; montos COP redondeados al entero al final.
- **Franja nocturna:** `19:00` a `06:00` con recargo del `35 %` (`1.35x`).
- **Recargo dominical/festivo:** `1.90x` vigente; `2.00x` desde el 2027-07-01 (Ley 2466 de 2025, art. 14).
- **Horas extras:** solo después de las 8 horas ordinarias diarias (minuto 481) y máximo 2 horas extras legales al día; HED `1.25x`.
- **Turnos predefinidos:**
  - `AM`: `05:00`–`13:00` (8 h) en días hábiles; sábados, domingos y festivos: `07:00`–`13:00` (6 h).
  - `PM`: `13:00`–`21:00` (8 h); en fin de semana/festivo solo bajo novedad/evento especial.
  - `INTERMEDIO`: `10:00`–`18:00` (8 h).
  - `PARTIDO`: `05:20`–`09:35` y `17:10`–`20:20` (7 h 25 m); permitido solo de lunes a viernes (no sábados, domingos ni festivos).
  - `DESCANSO`: `00:00`–`00:00` (0 h).
- **Festivos de Colombia:** cálculo dinámico para cualquier año con Ley Emiliani y festivos móviles de Pascua; domingos y festivos se liquidan con recargo dominical; turnos que cruzan medianoche evalúan el festivo del día siguiente.
- **Parámetros legales por año (`src/lib/legal-parameters.ts`):**
  - 2026: SMMLV `$1.750.905`; auxilio de transporte `$249.095`/mes; tope del auxilio `$3.501.810` (2 SMMLV).
  - 2027: SMMLV `$1.927.746`; auxilio de transporte `$294.254`/mes; tope `$3.855.492`.
- **Salario base por rol:** colaboradores nuevos `COACH`, `ASEADOR` y `ASESOR` ganan el SMMLV del año; `COACH_PRO` `$2.200.000` (o el SMMLV si es mayor). En esta fase solo se habilitan `COACH` y `COACH_PRO`.
- **IBC y deducciones:** piso legal proporcional del SMMLV cuando no se alcanza el mínimo en días trabajados; salud 4 % y pensión 4 % sobre IBC; auxilio de transporte, movilidad, monta y completar turno son no salariales y se excluyen del IBC.
- **Sedes Action Fitness Barranquilla:** `075` Plaza Campestre, `046` CC Viva (sede por defecto), `062` Altos Prado, `077` Calle 77.
- **Cuentas y acceso:** registro público crea `Employee` + `User` en `PENDING` con rol `EMPLOYEE`; solo Gerencia (`ADMIN`) aprueba a `ACTIVE`. Login por correo o cédula + contraseña; `ADMIN` requiere PIN. Cuenta `INACTIVE` o empleado inactivo no ingresa.
- **Auditoría:** ediciones/borrado de turnos y edición de empleados registran en `AuditLog`; las transiciones de quincena aún no (deuda E2.6).
- **Pendiente de decisión (E2.2):** existen dos cálculos de liquidación UI con netos distintos: en la medición del 2026-12-17 (coach SMMLV 2026, 5 turnos, quincena 1 de diciembre) la tabla quincenal da `$1.318.609` y el desprendible `$1.070.720`. La tabla suma el valor completo de las horas de turno al básico (duplica horas ordinarias en salario fijo) y el desprendible calcula pero no suma las horas extra salvo ajuste manual. Queda pendiente definir la fórmula oficial y el tratamiento dominical del salario fijo (1.90x completo o solo recargo 0.90) antes de crear la fuente única en servidor.

---

## 5. CRITERIOS DE ACEPTACIÓN DEL PROYECTO (ENTREGABLE FINAL)

El proyecto se considera completado cuando:
- [ ] Un nuevo gimnasio puede registrarse y obtener su espacio aislado.
- [ ] Dos gimnasios simultáneos no ven datos entre sí.
- [x] Se gestionan sedes, empleados y turnos correctamente. *(Sedes oficiales y CRUD de empleados/turnos; CRUD de sedes pendiente.)*
- [x] La nómina se calcula y cierra quincenalmente de forma íntegra. *(Cierre/reapertura/pago operativos; pendiente transaccionalidad, auditoría y fuente única de cálculo en servidor.)*
- [ ] La aplicación está desplegada en Vercel y documentada para los pitches comercial y técnico.
