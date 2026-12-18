> **Migración documental (2026-12-17):** auditoría/propuesta trasladada desde `docs/audits/2026-12-17-trello-vs-codigo.md`. Se conserva su fecha y alcance originales; esta copia no representa una nueva auditoría ni una revalidación del estado actual.

# Trello vs. código — 2026-12-17

Comparación del tablero **Nomiflex** (https://trello.com/b/DklTOJIz/nomiflex) con el repositorio.

- **Trello:** 21 tarjetas abiertas en 4 listas: Product Backlog (8), Sprint Backlog (9), To Do (2), In Progress (2). No existe lista "Done".
- **Código:** rama `frontend` (commit `3edd655`) y ramas remotas sin fusionar, revisadas con `git fetch` el 2026-12-17.

Leyenda: ✅ existe · 🟡 parcial o en otra rama · ❌ no existe · ⚠️ discrepancia de alcance.

## Estado por tarjeta

| Tarjeta | Lista Trello | Responsables Trello | Estado real en código |
|---|---|---|---|
| HU-01 Registro de empresa (NIT, multiempresa) | Sprint Backlog | Santiago Otalora, Yesid Palacio | ❌ No hay modelo `Company`/`Tenant` en ninguna rama. `/api/register` solo registra usuarios. |
| HU-2.1 Interfaz login Super Admin | In Progress | Jamh Muñoz | 🟡 `origin/feature/login-super-admin-ui` (2 commits): rediseño visual y modal 2FA. Solo interfaz. |
| HU-2.2 Autenticación Super Admin | Sprint Backlog | Santiago Otalora, Yesid Palacio | ❌ `SUPER_ADMIN` no existe en `prisma/schema.prisma` en ninguna rama (`UserRole` = ADMIN, EMPLOYEE). |
| HU-3.1 Sedes y centros de costos (backend) | Sprint Backlog | Santiago Otalora, Yesid Palacio | 🟡 Implementado en `origin/feature/locations-management` (16 commits, Milton Escamilla), sin fusionar. |
| HU-3.2 Interfaz de sedes | To Do | escamilladaniel28 | 🟡 Misma rama: `/admin/locations` con pruebas. |
| HU-04 Usuarios, invitaciones y roles (backend) | Product Backlog | — | 🟡 Existen `GET /api/admin/pending-users` y `POST /api/admin/approve-user`. Faltan invitaciones y aislamiento por empresa. |
| HU-4.1 Vista de usuarios y roles | Product Backlog | — | 🟡 Aprobación de pendientes en `/admin`; sin flujo de invitación. |
| HU-05 Gestión de colaboradores | Sprint Backlog | Santiago Otalora, Yesid Palacio | ✅ `api/admin/employees/[id]`, `api/employees`, carga masiva. Falta solo la parte multiempresa. |
| HU-06 Registro y validación de turnos | Sprint Backlog | Santiago Otalora, Yesid Palacio | 🟡 Bloqueo de solapamientos con prueba (`src/app/api/work-logs/route.ts:296`). Pendiente E2.3: el PUT no valida igual que el POST. Límite legal de horas extra no verificado. |
| HU-07 Motor de cálculo según CST | Sprint Backlog | Santiago Otalora, Yesid Palacio | 🟡 Existe; parámetros 2027 hechos (E2.0). Bloqueado por la decisión E2.2 (tabla quincenal vs. desprendible). |
| HU-08 Cierre de quincena y auditoría | Sprint Backlog | Santiago Otalora, Yesid Palacio | ✅ `api/admin/close-period`, `PayrollPeriod` (EN_CURSO/CERRADA/PAGADA), `AuditLog`, bloqueo de turnos en quincena cerrada. |
| HU-9.1 Detección de anomalías (backend) | Sprint Backlog | Santiago Otalora, Yesid Palacio | 🟡 `origin/develop`: auditor previo al cierre (Gemini/OpenAI, anonimización, caché `AiAuditCache`). Sin fusionar; 3 archivos en conflicto con `frontend`. |
| HU-9.2 Interfaz de alertas | Sprint Backlog | Jamh Muñoz, Daniela Zapata | 🟡 Botón de auditoría en `origin/develop`. |
| HU-10.1 / 10.2 Resumen ejecutivo con IA | Product Backlog | — | ❌ No iniciado. |
| HU-11.1 / 11.2 Asistente de chat (nómina y CST) | Product Backlog | — | ⚠️ `origin/develop` usa "HU-11" para un **explicador de desprendibles**, no para el chat. Alcance por acordar. |
| HU-12 Landing page comercial | In Progress | Jamh Muñoz, Daniela Zapata | 🟡 `src/app/page.tsx` existe; sin sección de planes/precios. |
| HU-13 Dashboard gerencial | To Do | Maryuris Aragón | 🟡 Base en `/admin` (consolidado). Rediseño del panel de empleado en `origin/feature/employee-dashboard-ux`. |
| HU-14 Desprendible en PDF | Product Backlog | — | ✅ `src/lib/payslip-pdf.ts`. NIT `900.852.147-3` fijo en código. |
| HU-15 Exportación Excel de trabajo suplementario | Product Backlog | — | ✅ `api/admin/export-quincena-excel`, `src/lib/multi-sheet-payroll-excel.ts`. Encabezado de empresa fijo en código. |

## Ramas remotas sin fusionar en `frontend`

| Rama | Commits por delante | Último commit | Tarjetas relacionadas |
|---|---|---|---|
| `origin/develop` / `origin/ai-integration-po` | 6 | 2026-12-15 | HU-09, "HU-11" (explicador) |
| `origin/feature/admin-shift-status-view` | 9 | 2026-12-15 | HU-13 (panel de turnos por empleado) |
| `origin/feature/employee-dashboard-ux` | 10 | 2026-12-17 | HU-13 |
| `origin/feature/locations-management` | 16 | 2026-12-17 | HU-3.1, HU-3.2 (incluye las ramas anteriores) |
| `origin/feature/login-super-admin-ui` | 2 | 2026-12-15 | HU-2.1 |
| `origin/main`, `origin/Backend` | 0 | 2026-12-14 | — (26 commits por detrás) |

## Hallazgos

🔴 **CRÍTICO — Multiempresa cosmética en `feature/locations-management`.**
`Location` tiene `companyId`, pero `User` no. `src/lib/auth.ts` (líneas 108–128 en esa rama) asigna `companyId = "default"` a todos los usuarios, así que el aislamiento entre empresas que prueban los tests no existe en la práctica. Contradice CLAUDE.md §8 (no implementar multitenancy sin propuesta aprobada). No fusionar hasta resolverlo.

🔴 **CRÍTICO — El sprint depende de un modelo que nadie tiene asignado.**
HU-01, HU-2.2, HU-3.1, HU-04 y HU-9.1 suponen empresas y Super Admin. Ninguna tarjeta cubre el modelo `Company`/`Tenant`, su migración ni el rol `SUPER_ADMIN`.

🟠 **IMPORTANTE — El tablero no refleja el repositorio.**
HU-14, HU-15 y casi toda HU-08 ya existen pero figuran como pendientes. HU-3.x está hecha en otra rama con otro responsable. Siete ramas con trabajo real no están vinculadas a tarjetas.

🟠 **IMPORTANTE — Trabajo del roadmap ausente en Trello.**
No hay tarjetas para: E2.2 (decisión de liquidación), E2.3 (PUT de turnos), actualización de salarios al mínimo 2027 en la base (antes del 2027-01-01), Etapa 1 de seguridad (autoseed, PIN por defecto, JWT sin revalidar), accesibilidad (V2, V3) ni la limpieza de tipos.

🟢 **MEJORA — Datos de empresa fijos en código.**
NIT y nombre de sede en `payslip-pdf.ts` y `multi-sheet-payroll-excel.ts` deberán venir del tenant cuando exista.

## Acciones recomendadas en Trello (pendientes de aprobación)

1. Crear lista "Done" y mover HU-14, HU-15 y HU-08 tras confirmarlas.
2. Crear "HU-00 — Modelo de empresa/tenant y migración" como dependencia de HU-01, HU-2.2, HU-3.1 y HU-04.
3. Mover HU-3.1/HU-3.2 a "In Progress" con referencia a `feature/locations-management` y bloquear su fusión hasta HU-00.
4. Crear tarjetas para E2.2 (ligada a HU-07), E2.3 (ligada a HU-06), salarios 2027 y Etapa 1 de seguridad.
5. Acordar con Milton Escamilla el alcance de HU-11.

Relacionado: `docs/ESTADO-ACTUAL.md`, `docs/baseline/2026-12-16-auditoria-baseline.md`.
