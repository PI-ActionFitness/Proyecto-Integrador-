> **Migración documental (2026-12-17):** contenido trasladado desde `nomiflex-docs /nomiflex-cerebro-docs/PRODUCT_BACKLOG.md`. La fecha y referencia de verificación del documento original se conservan como contexto histórico; no considerar sus métricas ni su estado como revalidados contra el HEAD actual. Consultar [estado actual](../status/current-status.md) y reauditar antes de tomar decisiones de implementación.

# 📋 Product Backlog — Nomiflex

**Producto:** Nomiflex (SaaS Multi-Empresa de Nómina y Control de Turnos para Gimnasios)  
**Rol:** Product Owner  
**Destinatario:** Scrum Master / Equipo de Desarrollo  
**Estado de implementación verificado:** 2026-12-17 (rama `frontend` @ `53fb943`, árbol limpio; `origin/frontend` en el mismo commit). El roadmap técnico vigente es el de la baseline `docs/baseline/2026-12-16-auditoria-baseline.md` (Etapas 0–6) y los pendientes inmediatos están en `docs/ESTADO-ACTUAL.md`; este backlog describe el producto objetivo.

---

## 🎯 Épicas del Producto

1. **Épica 1: Gestión Multi-Empresa (Backend + Frontend)** — Aislamiento por empresa (`Company`/`Organization`), Super Admin y gestión de sedes.
2. **Épica 2: Gestión de Nómina y Turnos (Backend)** — Colaboradores, turnos, motor de cálculo CST y cierre de quincena inmutable.
3. **Épica 3: Inteligencia Artificial (Backend + Frontend)** — Detección de anomalías en turnos y resúmenes ejecutivos generados por IA.
4. **Épica 4: UX/UI (Frontend)** — Landing page comercial, dashboard gerencial y exportación PDF/Excel.

---

## 📌 Historias de Usuario

| ID | Épica (Módulo) | Historia de Usuario | Prioridad | Estado al 2026-12-17 |
| :--- | :--- | :--- | :--- | :--- |
| **HU-01** | **Épica 1: Gestión Multi-Empresa (Backend + Frontend)** | Como **Dueño de Gimnasio**, quiero registrar mi empresa en Nomiflex con NIT y datos fiscales para habilitar mi espacio de trabajo aislado (tenant). | Alta | ❌ No implementado. Sin `Company`/`Organization`; `tenant.ts` fijo a Action Fitness. Plan: Etapa 5 (ADR E5.1). |
| **HU-02** | **Épica 1: Gestión Multi-Empresa (Backend + Frontend)** | Como **Super Admin**, quiero iniciar sesión con autenticación segura y código PIN para administrar las empresas y configuraciones globales del SaaS. | Alta | 🟡 Parcial. Login con PIN para `ADMIN` existe; no hay rol `SUPER_ADMIN` ni panel global en `frontend` (esbozado en `develop`). Deuda crítica E1.1 (autoseed/PIN por defecto). |
| **HU-03** | **Épica 1: Gestión Multi-Empresa (Backend + Frontend)** | Como **Administrador de Empresa**, quiero crear y gestionar múltiples sedes con su centro de costos para organizar la nómina por sucursal. | Alta | 🟡 Parcial. `Location` existe y `GET /api/locations` siembra las 4 sedes de Barranquilla (`075`, `046`, `062`, `077`); no hay CRUD de sedes ni filtro por empresa. |
| **HU-04** | **Épica 1: Gestión Multi-Empresa (Backend + Frontend)** | Como **Administrador de Empresa**, quiero invitar y aprobar usuarios (gerentes, coordinadores y colaboradores) asignándoles su rol para controlar el acceso según sus funciones. | Media | 🟡 Parcial. Registro público (`/register` → `PENDING`) y aprobación (`/api/admin/approve-user`) existen; solo roles `ADMIN`/`EMPLOYEE`, sin invitaciones ni roles jerárquicos. |
| **HU-05** | **Épica 2: Gestión de Nómina y Turnos (Backend)** | Como **Gerente de Nómina**, quiero crear y editar perfiles de colaboradores con su cargo, salario base y sede para mantener actualizada la base de personal. | Alta | ✅ Implementado. `/api/employees`, `PATCH /api/admin/employees/[id]`, modales de alta/edición y perfil 360; carga masiva desde Excel. Pendiente: cédula única (E1.5), Zod en todos los inputs (E3.2). |
| **HU-06** | **Épica 2: Gestión de Nómina y Turnos (Backend)** | Como **Coordinador / Colaborador**, quiero registrar turnos diarios (AM, PM, Partido o Descanso) validando que no haya solapamientos ni exceso de horas extras legales para evitar errores operativos. | Alta | ✅ Implementado en `POST /api/work-logs` (Zod, solapes, regla de partido, máx. 2 h extras, festivo detectado en servidor) + formulario modular `worklog/`. Parcial: `PUT` no replica todas las validaciones (C4). |
| **HU-07** | **Épica 2: Gestión de Nómina y Turnos (Backend)** | Como **Sistema de Nómina**, quiero calcular automáticamente horas ordinarias, recargos nocturnos, horas extras (HED, HEN, HEDF, HENF) y dominicales/festivos según el CST para garantizar liquidaciones exactas al centavo. | Alta | 🟡 Parcial. Motor en `src/lib/calculations.ts` + parámetros 2026/2027 (`legal-parameters.ts`), 4 decimales y 113 tests. **E2.2 analizado (2026-12-17):** tabla quincenal `$1.318.609` vs. desprendible `$1.070.720` (coach SMMLV 2026, 5 turnos); la tabla duplica horas ordinarias de salario fijo y el desprendible omite las horas extra. Pendiente decisión de fórmula/dominical y módulo de dominio único en servidor. |
| **HU-08** | **Épica 2: Gestión de Nómina y Turnos (Backend)** | Como **Gerente de Nómina**, quiero ejecutar el cierre inmutable de una quincena (Q1 o Q2) con registro de auditoría para bloquear modificaciones posteriores y proteger la integridad contable. | Alta | 🟡 Parcial. Cierre/reapertura/pago existen y bloquean con 403; no son transaccionales ni escriben en `AuditLog`, y el pago está duplicado (I1/E2.6). |
| **HU-09** | **Épica 3: Inteligencia Artificial (Backend + Frontend)** | Como **Gerente de Nómina**, quiero recibir alertas automáticas generadas por IA cuando se detecten anomalías en los turnos (exceso de horas, patrones inusuales o posibles registros duplicados) para corregir inconsistencias antes del cierre. | Alta | ❌ No implementado en `frontend` (hay trabajo en ramas `develop`/`ai-integration-po` sin integrar; E6.4). Existen alertas deterministas en UI (horas extra, partido). |
| **HU-10** | **Épica 3: Inteligencia Artificial (Backend + Frontend)** | Como **Gerente de Nómina**, quiero generar un resumen ejecutivo de la nómina quincenal redactado por IA (comparativa de costos, sedes con mayor gasto en recargos y alertas) para tomar decisiones financieras rápidas. | Media | ❌ No implementado en `frontend` (depende de E6.4). |
| **HU-11** | **Épica 3: Inteligencia Artificial (Backend + Frontend)** | Como **Administrador de Empresa**, quiero consultar en lenguaje natural al asistente de IA sobre el estado de la nómina o dudas del CST para obtener respuestas inmediatas sin revisar reportes manuales. | Baja | ❌ No implementado. |
| **HU-12** | **Épica 4: UX/UI (Frontend)** | Como **Visitante / Cliente Potencial**, quiero navegar una landing page comercial clara con propuesta de valor, planes y botón de registro para conocer Nomiflex y contratar el servicio. | Media | 🟡 Parcial. Landing `/` reescrita para Nomiflex (pizarra de turnos, proceso, sedes) con `PublicHeader` responsive; falta sección de planes/precios como tal. |
| **HU-13** | **Épica 4: UX/UI (Frontend)** | Como **Gerente de Nómina**, quiero visualizar un dashboard interactivo con filtros por sede, mes, quincena y detalle expandible por colaborador para supervisar la operación en tiempo real. | Alta | ✅ Implementado. `/admin` con consolidado mensual, nómina quincenal (`QuincenalPayrollView`), analítica (`ExecutiveAnalyticsDashboard` con Recharts) y perfil 360; responsive en móvil/escritorio. |
| **HU-14** | **Épica 4: UX/UI (Frontend)** | Como **Gerente / Colaborador**, quiero previsualizar y descargar el desprendible de pago en formato PDF con el desglose de devengados, deducciones e IBC para entregar soporte formal de pago. | Alta | ✅ Implementado en cliente (`PaySlipModal` + `payslip-calculations` + `payslip-pdf.ts`), con modal accesible y snapshot de caracterización. Pendiente E2.2: el desprendible omite el pago de horas extra salvo ajuste manual y difiere de la tabla quincenal. |
| **HU-15** | **Épica 4: UX/UI (Frontend)** | Como **Gerente de Nómina**, quiero exportar la planilla de trabajo suplementario en formato Excel corporativo con totales exactos y estilos listos para imprimir para enviarla a contabilidad. | Alta | ✅ Implementado. `GET /api/export` (Excel de turnos), `GET /api/admin/export-quincena-excel` (multihoja quincenal), plantilla y carga masiva de empleados. |

---

## 🧭 Relación con el roadmap técnico vigente

La baseline del 2026-12-16 organiza el trabajo en etapas:
- **Etapa 0 (estabilizar base):** E0.2, E0.3 y E0.4 cerradas; E0.1 (fusionar `develop`) y E0.5 pendientes.
- **Etapa 1 (seguridad crítica, E1.1–E1.6):** pendiente. Bloquea la credibilidad de HU-02/HU-04.
- **Etapa 2 (integridad financiera):** E2.0 y E2.7 cerradas; E2.2 analizado y pendiente de decisión de fórmula (tabla duplica horas ordinarias de salario fijo; desprendible omite extras); E2.3–E2.6 pendientes (HU-07/HU-08).
- **Etapa 3 (capas y contratos):** pendiente.
- **Etapa 4 (sistema visual):** E4.2 y E4.4 cerradas; E4.0/E4.1/E4.3 en curso o pendientes.
- **Etapa 5 (base multitenant):** pendiente (habilitante de HU-01/HU-02/HU-03/HU-04).
- **Etapa 6 (producto):** IA y programación de turnos pendientes (HU-09–HU-11).

Detalle completo en `docs/baseline/2026-12-16-auditoria-baseline.md` del repo `nomina-action-fitness`.
