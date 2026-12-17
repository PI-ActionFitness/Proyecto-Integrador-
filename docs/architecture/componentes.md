# Arquitectura de componentes

Estado al 2026-12-17 (rama `frontend`). Complementa `docs/baseline/2026-12-16-auditoria-baseline.md` y `docs/design/2026-12-16-rediseno-nomiflex.md`.

## Mapa

```text
src/components/
 ├── shell/      # Marco de la app: AppShell (barra lateral), PublicHeader, ThemeToggle, NomiflexMark
 ├── payslip/    # Desprendible de nómina (PaySlipModal)
 ├── payroll/    # Liquidación quincenal de la empresa (QuincenalPayrollView)
 ├── worklog/    # Registro de turnos (WorkLogForm)
 ├── admin/      # Piezas del panel de gerente (tabla consolidada, barra de cierre)
 └── *.tsx       # Modales y vistas aún sin carpeta propia (exportación por defecto)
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

## Cálculos de nómina: dos liquidaciones distintas (C3)

| Función | Dónde se usa | IBC | Transporte |
|---|---|---|---|
| `computeSettlement` (`payslip`) | Desprendible | Básico + recargo nocturno + dominical/festivo + incapacidad, con mínimo legal | Días editables × tarifa diaria |
| `computePayrollRows` (`payroll`) | Tabla quincenal | Básico + pago total de turnos | `calculateTransportAllowance` por 15 días |

Dan netos distintos para el mismo empleado. Se mantienen separadas a propósito hasta que se decida la fuente de verdad (E2.2).

## Red de seguridad de tests

- `src/components/__tests__/characterization.test.tsx` renderiza `PaySlipModal`, `QuincenalPayrollView` y `WorkLogForm` a HTML con `react-dom/server` (fecha congelada) y lo compara con snapshots. **Un cambio de estilo o de cálculo los hará fallar**: es lo esperado.
  - Si el cambio es intencionado, revisa el diff y regenera con `npx vitest run -u src/components/__tests__`.
  - Si no lo es, el test acaba de detectar una regresión.
- Cada carpeta tiene tests de valores exactos de sus funciones puras en `__tests__/`.
- `npm test` ejecuta todo; el CI (`.github/workflows/ci.yml`) también verifica typecheck, lint y migraciones.
