# Sincronización Trello ↔ código — 2026-12-18

- **Tablero:** Nomiflex (https://trello.com/b/DklTOJIz/nomiflex)
- **Código:** `frontend @ 11b1782` (local; push pendiente). Verificado con typecheck, lint, 214 tests, build y pruebas de punta a punta contra PostgreSQL en Docker.
- **Base:** [auditoría Trello vs. código del 2026-12-17](../2026-12-17-trello-vs-codigo.md) (21 tarjetas en 4 listas; sin lista "Done").
- **Aplicado el 2026-12-18** con el conector de Trello, con un ajuste: el tablero ya tenía las listas "Review" y "Done", así que las tarjetas terminadas pasaron a **Review** (código integrado y probado, pendiente de revisión del equipo) y no a "Done". Tras la revisión se mueven a "Done".
- En todas las tarjetas movidas se publicó un comentario con el detalle. Se crearon las 6 tarjetas nuevas; el ajuste salarial vence el 2027-01-01 a las 09:00 (hora de Bogotá), con aviso un día antes.
- **Sin tocar:** HU-01 (Registro de empresa) figura en "Done", pero el código no tiene modelo de empresa. Lo dejé anotado en la tarjeta HU-00 para que el equipo revise su estado.

## Cambios por tarjeta

| Tarjeta | Lista actual → propuesta | Estado en código | Comentario para la tarjeta |
|---|---|---|---|
| HU-3.1 Sedes y centros de costos (backend) | Sprint Backlog → **Done** | ✅ Integrado | CRUD de sedes en `frontend` (`/api/locations`, `/api/locations/[id]`) desde `feature/locations-management`. Migración `1_locations_and_ai_cache`. Pendiente: aislamiento real por empresa (`companyId = "default"`) depende de HU-00/E5.1. |
| HU-3.2 Interfaz de sedes | To Do → **Done** | ✅ Integrado | `/admin/locations` dentro del marco de la app, entrada "Sedes" en el menú, diálogos accesibles, probado en claro/oscuro, 390 y 1440 px. |
| HU-06 Registro y validación de turnos | Sprint Backlog → **Done** | ✅ | El PUT aplica las mismas reglas que el POST (E2.3). Selector "Día extra" en registro y edición. |
| HU-07 Motor de cálculo según CST | Sprint Backlog → **Done** (con checklist) | ✅ | Liquidación única `src/lib/payroll` para tabla, desprendible, PDF, Excel, IA y tarjeta "Nómina estimada". Horas extra desde la 8.ª hora; nocturna 1,75×; recargos sumados en festivo. Neto verificado: $1.205.341 (coach, Q2 dic-2026) en todas las salidas. Checklist: confirmar con asesor movilidad para todos, suma de recargos en extras festivas y si monta/completar turno son salariales. |
| HU-14 Desprendible en PDF | Product Backlog → **Done** | ✅ | Coincide con la tabla; el PDF lista horas extra y días extra. |
| HU-15 Exportación Excel | Product Backlog → **Done** | ✅ | Excel multihoja con la liquidación única y columna de movilidad. |
| HU-05 Gestión de colaboradores | Sprint Backlog → **Done** | ✅ | Salario por defecto = mínimo del año en curso, editable. Reinicio de contraseña con cambio obligatorio. |
| HU-9.1 Detección de anomalías (backend) | Sprint Backlog → **In Progress** | 🟡 Integrado | Auditoría previa al cierre integrada desde `develop` (Gemini/OpenAI o simulada sin claves). Falta probar con proveedor real. |
| HU-9.2 Interfaz de alertas | Sprint Backlog → **In Progress** | 🟡 Integrado | Botón "Auditar nómina con IA" y panel de hallazgos en `/admin`, alineados con el sistema visual. |
| HU-08 Cierre de quincena y auditoría | Sprint Backlog (sin cambio) | 🟡 | Funciona; pendiente cierre transaccional y auditado (E2.6/SEC-05) y foto de la liquidación al cerrar (E2.5). |
| HU-13 Dashboard gerencial | To Do → **In Progress** | 🟡 Integrado | Panel de turnos por empleado y dashboard de empleado integrados; la tarjeta "Nómina estimada" ya usa la liquidación única. |
| HU-2.1 Interfaz login Super Admin | In Progress (sin cambio) | 🟡 | `feature/login-super-admin-ui` (2 commits) sigue sin integrar; depende de HU-2.2. |
| HU-2.2 Autenticación Super Admin | Sprint Backlog (sin cambio) | ❌ | Sin rol `SUPER_ADMIN`. Hecho de base: sin autoseed ni PIN por defecto (E1.1) y sesión revalidada (E1.2). |
| HU-01 Registro de empresa | Sprint Backlog (sin cambio) | ❌ | Bloqueada por HU-00 (modelo de empresa y ADR de multitenancy). |
| HU-04 / HU-4.1 Usuarios y roles | Product Backlog (sin cambio) | 🟡 | Sin cambios funcionales; el reinicio de contraseña ahora obliga a cambiarla. |
| HU-10.x, HU-11.x, HU-12 | Sin cambio | — | Sin trabajo en esta sesión. El explicador de desprendibles ("HU-11" en `develop`) quedó integrado como botón; acordar si se registra como tarjeta propia. |

## Tarjetas nuevas propuestas

| Tarjeta | Lista | Contenido |
|---|---|---|
| **Seguridad E1.1–E1.3** | Done | Sin autoseed ni PIN por defecto; JWT de 12 h revalidado cada 5 min; contraseña temporal (cédula) con cambio obligatorio en `/cambiar-contrasena`. Probado de punta a punta. |
| **Ajuste salarial 2027 (1 de enero)** | To Do, vence 2027-01-01 | `npm run db:adjust-salaries -- --mode=annual --year=2027` (simular) y luego con `--apply`. Mínimo → $1.927.746; COACH_PRO $2.200.000 → $2.422.199. Bloqueado antes de esa fecha y no repetible. Ya hecho: salarios bajo el mínimo 2026 → $1.750.905. |
| **Importación masiva: contraseña temporal (SEC-02)** | Product Backlog | Las cuentas importadas usan la cédula sin marcar el cambio obligatorio. |
| **Validación con asesor laboral** | To Do | Movilidad para todos, suma de recargos en extras festivas, carácter salarial de monta y completar turno. |
| **HU-00 Modelo de empresa / ADR multitenancy** | Sprint Backlog | Ya propuesta el 2026-12-17; sigue siendo dependencia de HU-01, HU-2.2 y del aislamiento de sedes e IA. |
| **E1.4–E1.6 seguridad restante** | Product Backlog | Mensajes de login genéricos y límite de intentos compartido; cédula única; seed sin datos reales. |

