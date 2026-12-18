> **Migración documental (2026-12-17):** contenido trasladado desde `nomiflex-docs /nomiflex-cerebro-docs/decisiones.md`. La fecha y referencia de verificación del documento original se conservan como contexto histórico; no considerar sus métricas ni su estado como revalidados contra el HEAD actual. Consultar [estado actual](../status/current-status.md) y reauditar antes de tomar decisiones de implementación.

# Decisiones Técnicas y de Negocio Cerradas — Nomiflex

Este documento contiene acuerdos aprobados que **no deben revertirse ni modificarse** sin aprobación explícita del equipo y gerencia.

> Actualizado al 2026-12-17 con las decisiones vigentes en el código (`frontend` @ `53fb943`, árbol limpio; `origin/frontend` en el mismo commit). Pendientes inmediatos en `docs/ESTADO-ACTUAL.md` del repo de código.

## 1. Precisión Matemática y Redondeo Financiero
- **Decisión:** El valor de la hora ordinaria (`calculateHourlyRate`) se calcula dividiendo el salario base entre `210` y redondeando a **4 decimales** (`Math.round((baseSalary / 210) * 10000) / 10000`, ej. `$1.750.905 / 210 = 8337.6429`). Los montos monetarios en pesos COP (`totalPayment`, recargos) solo se redondean al entero más cercano (`Math.round`) al final del cálculo.
- **Motivo:** Alinear al centavo ($0 de diferencia) los volantes generados por el sistema con los recibos contables reales de Action Fitness (validado en `src/lib/__tests__/calculations.test.ts`).

## 2. Franja Nocturna Aplicada al Cálculo
- **Decisión:** En `PAYROLL_CONSTANTS` y `splitDayAndNightMinutes()`, el horario nocturno se evalúa desde las **19:00 (7:00 PM) hasta las 06:00 (6:00 AM)** con recargo del `35%` (`1.35x`).
- **Motivo:** Regla vigente configurada en el motor de liquidación del proyecto. No cambiar este umbral sin actualizar simultáneamente `constants.ts`, `calculations.ts` y la suite de pruebas en `calculations.test.ts`.

## 3. Inmutabilidad de Períodos Cerrados y Pagados
- **Decisión:** Ningún endpoint puede crear (`POST`), editar (`PUT`) ni eliminar (`DELETE`) un `WorkLog` cuya fecha pertenezca a un `PayrollPeriod` en estado `CERRADA` o `PAGADA` (debe responder HTTP `403`). Un período `PAGADA` no puede reabrirse bajo ninguna circunstancia (devuelve `400` si se intenta).
- **Motivo:** Garantizar integridad contable y respaldo ante auditorías laborales.
- **Implementación:** `isPeriodClosedForDate()` (`src/lib/payroll-period-utils.ts`) en los handlers de turnos; `src/app/api/admin/close-period/route.ts` y `src/app/api/payroll-periods/[id]/pay/route.ts` en las transiciones.

## 4. Aislamiento de Datos por Rol y 2FA Administrativo
- **Decisión:**
  - Un usuario con rol `EMPLOYEE` jamás puede consultar, crear, exportar ni eliminar turnos de otro empleado; el backend fuerza `employeeId = session.user.employeeId` ignorando parámetros externos.
  - Solo el rol `ADMIN` puede editar (`PUT`) turnos ya registrados, gestionar empleados y aprobar cuentas `PENDING`.
  - El acceso `ADMIN` exige obligatoriamente `securityPin` verificado con `bcrypt` en `authorize()`.
  - En esta fase solo se permiten roles laborales `COACH` y `COACH_PRO` en registro/creación/edición (`ASEADOR` y `ASESOR` quedan en mantenimiento).
- **Implementación:** `src/lib/auth.ts`, `src/proxy.ts` y verificación de rol en cada route handler.

## 5. Blindaje Legal de IBC (Ley 100 de 1993)
- **Decisión:** Si un colaborador no alcanza el mínimo legal en los días trabajados de la quincena, el cálculo del Ingreso Base de Cotización (IBC) para Salud (4%) y Pensión (4%) aplica el piso proporcional del SMMLV vigente, excluyendo conceptos no salariales (auxilio de transporte, movilidad, monta, completar turno).
- **Estado:** Implementado en los cálculos de UI (`payslip-calculations.ts` y `quincenal-calculations.ts`); pendiente persistirlo en servidor como fuente única (E2.2/E2.5).

## 6. Generación de Documentos PDF y Excel en Cliente
- **Decisión:** Los desprendibles de pago (`PaySlipModal.tsx` + `payslip-pdf.ts`), el reporte consolidado (`pdf.ts`) y los Excel (`excel.ts`, `multi-sheet-payroll-excel.ts`, `xlsx-js-style`) se generan del lado del cliente/servidor sin servicios externos de renderizado.
- **Motivo:** Evitar sobrecarga de CPU/memoria en funciones serverless de Vercel y mantener respuesta instantánea al descargar.

## 7. Parámetros Legales Versionados por Año y Recargo Dominical por Fecha
- **Decisión:** `src/lib/legal-parameters.ts` es la única fuente de SMMLV, auxilio de transporte, tope de auxilio (`2 * SMMLV`) y recargo dominical/festivo.
  - 2026: SMMLV `$1.750.905`, auxilio `$249.095`.
  - 2027: SMMLV `$1.927.746`, auxilio `$294.254` (acuerdo tripartito del 15-12-2026).
  - Recargo dominical/festivo: `1.90x` hasta el 2026-06-30 y para el período 2026–primer semestre 2027 según la fecha; `2.00x` desde el **2027-07-01** (Ley 2466 de 2025, art. 14). Se conserva `1.90x` antes de 2026-07 para no alterar lo ya liquidado.
  - Cada cálculo usa el año o la fecha de su período; los períodos históricos no cambian.
- **Motivo:** Cumplir cambios legales anuales sin romper liquidaciones ya emitidas. E2.0 cerrada (2026-12-17); la carga de parámetros en base de datos con vigencia queda como E2.1.
- **Nota pendiente fuera del código:** subir en la base a `$1.927.746` los salarios de quienes ganan el mínimo desde el 2027-01-01.

## 8. Fechas de Negocio: UTC y Hora de Colombia
- **Decisión:**
  - Fechas de turnos, rangos de quincena y agrupaciones se calculan en **UTC** (`Date.UTC`), con fecha `"YYYY-MM-DD"` normalizada a mediodía UTC cuando se evita desfase.
  - "Hoy", año legal en curso y valores por defecto de formularios/exportaciones usan `src/lib/colombia-time.ts` (`todayInColombia`, `colombiaYearMonth`), con UTC−5 fijo.
- **Motivo:** `toISOString()`/UTC adelantaban el día desde las 19:00 hora Colombia (E2.7 corregido). El año legal de un período usa la fecha de Colombia.

## 9. Marca y Tenant Activo
- **Decisión:** **Nomiflex** es la plataforma y **Action Fitness** es el gimnasio cliente activo. El gimnasio activo se lee siempre de `CURRENT_TENANT` (`src/lib/tenant.ts`); las sedes, de `ACTION_FITNESS_LOCATIONS` (`constants.ts`). Ningún componente nuevo escribe el nombre del gimnasio a mano.
- **Motivo:** Preparar la Etapa 5 (`Organization` + `Membership`) sin un selector de gimnasio falso mientras no exista multiempresa real. El valor es fijo hasta esa etapa.

## 10. Modularización de Componentes y Red de Seguridad
- **Decisión:** Los componentes se organizan por carpeta funcional (`shell`, `payslip`, `payroll`, `worklog`, `admin`) con el patrón: lógica pura testeada → hook → subcomponentes → orquestador delgado + barril `index.ts`. Todo export con nombre salvo archivos de convención de Next y `src/proxy.ts`.
- **Red de seguridad:** `src/components/__tests__/characterization.test.tsx` compara HTML con snapshot de `PaySlipModal`, `QuincenalPayrollView` y `WorkLogForm` (fecha congelada). Si un cambio de estilo/cálculo rompe el snapshot: revisar el diff y, si es intencional, regenerar con `npx vitest run -u src/components/__tests__`.

## 11. Liquidación Única (2026-12-18; reemplaza la decisión temporal de dos liquidaciones)
- **Decisión:** `src/lib/payroll` (`computeShiftPay`, `computePeriodSupplements`, `settlePeriod`) es la única fuente de cálculo de la liquidación para tabla, desprendible, PDF, Excel, IA y tarjeta "Nómina estimada". Con salario fijo, encima del básico solo se pagan recargos, horas extra y las horas ordinarias de los días extra. Reglas en [reglas de negocio §7](../product/business-rules.md).
- **Verificación:** cálculo a mano y prueba de punta a punta (neto Q2 dic-2026 del coach $1.205.341 en todas las salidas).

### Histórico: dos liquidaciones coexistentes (decisión temporal, superada)
- **Decisión:** Mientras se define la fuente única de cálculo en servidor (E2.2), se mantienen separadas y aisladas:
  - `computeSettlement` (desprendible): básico + recargo nocturno + dominical/festivo + incapacidad, con mínimo legal; días de transporte editables.
  - `computePayrollRows` (tabla quincenal): básico + pago total de turnos + `calculateTransportAllowance` por 15 días.
- **Medición 2026-12-17 (coach SMMLV 2026, 5 turnos, quincena 1 de diciembre):** tabla `$1.318.609` vs. desprendible `$1.070.720` (+23 % en la tabla). Causas: la tabla suma el valor completo de las horas de turno al básico (para salario fijo duplica las horas ordinarias); el desprendible calcula `shiftMetrics.otPay` pero no lo suma al devengado salvo ajuste manual.
- **Motivo:** Reflejan dos liquidaciones existentes que dan netos distintos para el mismo empleado. No unificarlas en un refactor cosmético sin decisión de negocio; ambas tienen tests propios. Decisión pendiente de gerencia/asesor (ver `dudas-tecnicas.md`, E2.2): fórmula oficial y si el dominical para salario fijo es 1.90x completo o solo recargo 0.90; recomendación en `docs/ESTADO-ACTUAL.md`: modelo del desprendible + sumar horas extra.

## 12. Sistema Visual: Paleta Estable y Utilidades Semánticas
- **Decisión:** La paleta y tokens de `src/app/globals.css` **no se reemplazan** (CLAUDE.md §6). El código nuevo usa utilidades semánticas (`bg-canvas`, `bg-surface`, `text-ink`, `text-ink-2`, `text-ink-3`, `border-line`, `bg-accent`, `text-accent-ink`, `text-money`, `text-alert`, `bg-live`, `bg-shell`, `text-shell-ink`, `border-shell-line`). Los nombres de Tailwind remapeados (`amber-*` = azul de marca) no deben usarse en código nuevo.
- **Motivo:** Evitar fugas a la paleta por defecto de Tailwind y mantener contraste en claro/oscuro. La migración de componentes existentes es E4.1.
- **Tipografía y tema:** Inter vía `next/font` (`--font-inter`); tema claro/oscuro aplicado antes del primer render con script en `<head>` y `data-theme`; respeto a `prefers-reduced-motion`.

## 13. Accesibilidad de Interacción (Modales y Notificaciones)
- **Decisión:** Todo modal usa `useModalA11y` (`role="dialog"`, `aria-modal`, `aria-labelledby`, foco atrapado, cierre con Escape y devolución del foco al cerrar). Las notificaciones (`ToastProvider`) se anuncian a lectores de pantalla con región `aria-live`. Los botones de solo icono deben tener `aria-label` y objetivo táctil mínimo de 24 px.
- **Motivo:** Cumplir WCAG 2.2 (2.1.2, 2.4.3, 4.1.3, 2.5.8) tras la auditoría visual 2026-12-16 (V2, V3 y V4 parcial resueltos).

## 14. Día Extra por Turno (2026-12-18)
- **Decisión:** `WorkLog.isExtraDay` (selector en el registro y la edición de turnos). Falso: el salario cubre las horas ordinarias y se paga solo el recargo. Verdadero: también se pagan las horas ordinarias (1,00×). El cambio queda en la auditoría del PUT.

## 15. Horas Extra (2026-12-18)
- **Decisión:** cuentan desde la 8.ª hora después del inicio del turno. Diurna 1,25×, nocturna 1,75×; en domingo/festivo se suma el recargo dominical. Pendiente de confirmar con asesor el criterio de suma.

## 16. Salarios 2027 (2026-12-18)
- **Decisión:** dos pasos. Ya aplicado: salarios bajo el mínimo 2026 → $1.750.905. El 1 de enero de 2027: incremento con la variación del mínimo para todos (mínimo → $1.927.746; COACH_PRO $2.200.000 → $2.422.199). No se cambia antes porque `baseSalary` no tiene fecha de vigencia y diciembre se pagaría con el salario 2027.

## 17. Contraseña Temporal y Sesiones (2026-12-18)
- **Decisión:** el reinicio deja la cédula como contraseña temporal y marca `User.mustChangePassword`; hasta cambiarla, `proxy.ts` redirige las páginas a `/cambiar-contrasena` y responde 403 a las API. Mínimo 8 caracteres y distinta de la actual. Sesión JWT de 12 h revalidada contra la base cada 5 min. Sin autoseed ni PIN por defecto.

## 18. Reglas del Dashboard `/admin` (2026-12-18)
- **Decisión:** `src/lib/dashboard/summary.ts` calcula las cifras de las tarjetas y las series de las gráficas del dashboard. (1) El básico estimado cuenta solo empleados activos; con filtro de sede se cuenta en la sede de contrato (`employee.locationId`) y el suplementario en la sede del turno, así un visitante suma suplementario pero no básico. (2) "Horas festivas" son las horas ordinarias en domingo/festivo; las extras festivas cuentan solo como horas extra (antes iban en ambas columnas). (3) Los turnos sin sede se agrupan como "Sin sede".
- **Motivo:** Que la tarjeta cuadre con las columnas Básico y Suplementario de la tabla quincenal y del Excel, sin doble conteo ni sedes inventadas.
