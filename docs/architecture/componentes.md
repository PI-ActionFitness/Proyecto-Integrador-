# Arquitectura de componentes

Estado al 2026-12-18 (rama `integration/locations-to-frontend`). Complementa `docs/baseline/2026-12-16-auditoria-baseline.md` y `docs/design/2026-12-16-rediseno-nomiflex.md`.

## Mapa

```text
src/components/
 ├── shell/      # Marco de la app: AppShell (barra lateral), PublicHeader, ThemeToggle, NomiflexMark
 ├── payslip/    # Desprendible de nómina (PaySlipModal)
 ├── payroll/    # Liquidación quincenal de la empresa (QuincenalPayrollView)
 ├── worklog/    # Registro de turnos (WorkLogForm)
 ├── locations/  # Sedes y centros de costos (/admin/locations): tabla, modales, useLocationsAdmin
 ├── admin/      # Piezas del panel de gerente (tabla consolidada, barra de cierre)
 └── *.tsx       # Modales y vistas aún sin carpeta propia (exportación con nombre)
```

Cada carpeta de funcionalidad sigue el mismo patrón:

| Pieza | Responsabilidad | Ejemplo |
|---|---|---|
| `*-calculations.ts` / `*-rules.ts` | Funciones puras: cálculos de dinero, horas y reglas de negocio. Sin React | `payslip/payslip-calculations.ts` |
| `use*.ts` | Estado, efectos, peticiones a la API y acciones | `payroll/useQuincenaPayroll.ts` |
| Subcomponentes | Presentación; reciben el estado por props | `payslip/TransportField.tsx` |
| Orquestador | Une hook y subcomponentes; unas 100-130 líneas | `worklog/WorkLogForm.tsx` |
| `index.ts` | Barril con `export *` | `@/components/payslip` |

## Convenciones

- **Exportaciones con nombre** en todo lo nuevo. Los archivos de convención de Next (`page`, `layout`, `loading`, `error`, `not-found`) y `src/proxy.ts` mantienen `export default`.
- **Importar desde el barril**: `import { PaySlipModal } from "@/components/payslip"`.
- **El orden de los hooks y efectos importa.** En `usePaySlipForm` y `useWorkLogForm` los efectos sincronizan campos dependientes; reordenarlos cambia qué valor gana.
- **Estilos**: en código nuevo, utilidades semánticas (`bg-canvas`, `text-ink`, `bg-accent`, `text-money`, `bg-shell`…) en lugar de los nombres de Tailwind remapeados (`amber-*` es azul de marca). Ver `src/app/globals.css`.
- **Gimnasio activo**: siempre desde `CURRENT_TENANT` (`src/lib/tenant.ts`), nunca escrito a mano.

## Módulos de `src/lib` y `src/hooks` que usa la interfaz

| Módulo | Para qué |
|---|---|
| `lib/legal-parameters.ts` | SMMLV, auxilio de transporte y tope por año; recargo dominical por fecha (1.90x hasta el 30-06-2027, 2.00x desde el 01-07-2027). **Única fuente de esos valores**: para un año nuevo se añade una entrada aquí |
| `lib/colombia-time.ts` | "Hoy" y año/mes en curso en hora de Colombia (UTC−5). No usar `toISOString()` para la fecha del día |
| `lib/user-error-message.ts` | `toUserErrorMessage`, `errorMessageOf`, `errorCodeOf`: manejo de errores sin `any` |
| `lib/enum-guards.ts` | `isRole`, `isShiftType`: validan entrada externa contra los enums de Prisma |
| `hooks/useModalA11y.ts` | Diálogo accesible: rol, título, Escape, foco atrapado y devuelto. Todo modal nuevo debe usarlo |

## Cálculos de nómina: una sola liquidación (E2.2)

Desde el 2026-12-18 todas las salidas usan `src/lib/payroll`:

- `computeShiftPay(baseSalary, turno)`: lo que el turno paga **encima del salario fijo**. Incluye recargo nocturno (35 %), recargo dominical/festivo (multiplicador − 1), horas extra y, si `isExtraDay`, las horas ordinarias (1,00×).
- `computePeriodSupplements`: suma exacta por concepto y redondeo a pesos una vez por concepto.
- `settlePeriod`: básico, suplementarios, transporte, movilidad, ajustes manuales, IBC con mínimo proporcional, salud, pensión y neto. El desprendible pasa sus campos editables como `overrides`; la tabla y el Excel usan los valores por defecto, así que sin ajustes coinciden.

### Histórico: dos liquidaciones distintas (C3, resuelto)

| Función | Dónde se usa | IBC | Transporte |
|---|---|---|---|
| `computeSettlement` (`payslip`) | Desprendible | Básico + recargo nocturno + dominical/festivo + incapacidad, con mínimo legal | Días editables × tarifa diaria |
| `computePayrollRows` (`payroll`) | Tabla quincenal | Básico + pago total de turnos | `calculateTransportAllowance` por 15 días |

Dan netos distintos para el mismo empleado. Ejemplo medido (coach con SMMLV 2026, 5 turnos en la quincena 1 de diciembre): tabla 1.318.609, desprendible 1.070.720.

- La tabla suma el valor completo de las horas de turno al básico: para salario fijo, las horas ordinarias se pagan dos veces.
- El desprendible calcula las horas extra (`shiftMetrics.otPay`) pero no las suma al devengado salvo ajuste manual del recargo.

Se mantienen separadas a propósito hasta que se decida la fuente de verdad (E2.2).

## Red de seguridad de tests

- `src/components/__tests__/characterization.test.tsx` renderiza `PaySlipModal`, `QuincenalPayrollView` y `WorkLogForm` a HTML con `react-dom/server` (fecha congelada) y lo compara con snapshots. **Un cambio de estilo o de cálculo los hará fallar**: es lo esperado.
  - Si el cambio es intencionado, revisa el diff y regenera con `npx vitest run -u src/components/__tests__`.
  - Si no lo es, el test acaba de detectar una regresión.
- Cada carpeta tiene tests de valores exactos de sus funciones puras en `__tests__/`.
- `npm test` ejecuta todo; el CI (`.github/workflows/ci.yml`) también verifica typecheck, lint y migraciones.

## Sedes (`components/locations`, HU-3.2)

- `useLocationsAdmin` carga y muta sedes. El estado solo cambia en los callbacks de la promesa (regla `set-state-in-effect`).
- `LocationDialog` es el marco común de los tres diálogos (nueva, editar, eliminar) y aplica `useModalA11y`.
- La API (`/api/locations`, `/api/locations/[id]`) exige sesión. Reglas:
  - nombre y código únicos;
  - 409 al borrar una sede con empleados o turnos;
  - no se puede desactivar ni borrar la última sede activa.
- `Location.companyId` vale `"default"` para todas: **no hay aislamiento real entre empresas** hasta el ADR de multitenancy (E5.1).
