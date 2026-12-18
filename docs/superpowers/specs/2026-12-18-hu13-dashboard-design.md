# HU-13 — Dashboard gerencial: resumen único y estados de error

Fecha: 2026-12-18 · Estado: aprobado

## Intención

El gerente filtra `/admin` por sede, mes y quincena y debe poder confiar en que lo que ve corresponde a esos filtros y coincide con la liquidación (tabla quincenal, desprendible, Excel). Hoy los números del dashboard se calculan en varios sitios con reglas distintas y los errores se ven como "no hay datos".

## Huecos verificados en el código

1. Un fallo de la consulta se muestra como "No hay empleados con el filtro seleccionado" (`useAdminConsolidated`).
2. "Nómina estimada" suma el básico de empleados inactivos.
3. Con filtro de sede, el básico completo de un empleado de otra sede se suma si hizo un turno en ella.
4. "N con turnos en este periodo" cuenta también a quienes no tienen turnos.
5. Horas extra/festivas de la API usan `calculateDetailedShiftHours`; la gráfica diaria usa `hoursWorked − 8`. El dinero ya usa `computeShiftPay`.
6. Las gráficas atribuyen turnos sin sede a "Plaza Campestre" y muestran días de muestra cuando no hay datos.
7. Los KPI se calculan en el hook y en `ExecutiveAnalyticsDashboard` con redondeos distintos.
8. La API no valida `year`/`month`: un valor inválido termina en 500.

## Objetivos

- Un módulo puro `summarizeDashboard` como única fuente de tarjetas, serie por sede y serie diaria, basado en el motor de nómina (`computeShiftPay`, `computePeriodSupplements`).
- Horas de la API calculadas con el motor (regla de la 8.ª hora).
- Arreglos 2, 3, 4 y 6.
- Estados de error visibles con reintento en tabla y gráficas.
- Validación Zod de los parámetros de `/api/admin/consolidated` (400 en entrada inválida).

## No objetivos

- Filtros en la URL.
- Selector de periodo único compartido con la pestaña quincenal.
- Aislamiento por empresa (depende de HU-00).
- Rediseño visual de las gráficas.

## Reglas de negocio

- Básico estimado: solo empleados activos, proporcional al periodo (mes o quincena).
- Con filtro de sede: el básico cuenta en la sede de contrato del empleado; el suplementario en la sede donde se hizo cada turno. *(Decisión de Claude, revisable.)*
- Turnos sin sede se agrupan como "Sin sede".
- Suplementario redondeado una vez por empleado y periodo, igual que `computePeriodSupplements`.

## Enfoques considerados

- **A. Corregir en el sitio:** rápido, pero deja el cálculo repartido y difícil de probar.
- **B. Resumen único + URL + selector compartido:** completo, pero incluye cambios de navegación que no afectan a los números.
- **Punto medio (elegido):** el resumen único y los arreglos de A; la navegación queda en backlog. Gana una fuente de verdad probada sin el costo de B.

## Queda al criterio del implementador

Ubicación del módulo (`src/lib/dashboard/`), forma exacta de los tipos y textos de los estados vacíos/error, siempre con las utilidades semánticas de `globals.css`.

## Verificación

Tests unitarios de `summarizeDashboard` (filtros, inactivos, sede de contrato, sin sede, redondeo), test de la API (400 y horas del motor), suite completa, typecheck, lint, build y un cuadre manual de un periodo entre tarjeta, tabla, quincenal y Excel.
