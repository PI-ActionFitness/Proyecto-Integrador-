# HU-13: ejecución con subagentes, verificación y Trello

- **Fecha:** 2026-12-18 (noche)
- **Rama:** `feature/hu13-dashboard`, creada desde `frontend` @ `cc5cbaa`
- **Commits:** `6df3e06` a `157219b`, 11 en total
- **Diseño:** `docs/superpowers/specs/2026-12-18-hu13-dashboard-design.md`
- **Plan:** `docs/superpowers/plans/2026-12-18-hu13-dashboard.md`
- **Método:** desarrollo con subagentes. Cada tarea tuvo un implementador y una revisión, más una revisión final de toda la rama y una prueba en el navegador hecha por el coordinador.
- **Objetivo adicional:** comparar el costo y la eficacia de este método frente a implementar todo en una sola sesión.

## 1. Alcance

Se eligió un punto medio entre dos enfoques: corregir en el sitio, o construir un resumen único con navegación nueva. Incluye:

- **Resumen único** del dashboard (`src/lib/dashboard/summary.ts`).
- **Horas calculadas con el motor de nómina** en `/api/admin/consolidated`.
- **Validación Zod** de los parámetros.
- **Estados de error con "Reintentar".**

Quedó fuera:

- **HU-13.1:** filtros en la URL.
- **HU-13.2:** selector de periodo único.
- **Aislamiento por empresa:** depende de HU-00.

## 2. Ejecución por tarea

| Tarea | Implementador | Revisión | Rondas de corrección | Resultado |
|---|---|---|---|---|
| 1. Módulo `summarizeDashboard` | Sonnet | Sonnet: aprobada, 4 menores | 0 | 10 tests |
| 2. API con motor y Zod | Sonnet | Sonnet: aprobada, 5 menores | 0 | 7 tests de ruta |
| 3. Hook, tabla y gráficas | Sonnet | Sonnet: **necesitaba correcciones** (2 importantes) | 1 (re-revisión con Haiku) | Respuesta 200 con datos inválidos tratada como error; tests del hook |
| 4. Build y documentación | Sonnet | Haiku: **necesitaba correcciones** (2 importantes) | 2 (re-revisión con Haiku) | Redacción ajustada al alcance real; resultados de la prueba E2E |
| Revisión final de la rama | — | **Opus:** "con correcciones" (2 importantes, 5 menores) | 1 ronda única (Sonnet) + re-revisión (Sonnet) | Resumen ligado a los filtros que lo produjeron; error en las gráficas |

## 3. Costo

Tokens consumidos por cada subagente, según lo reportado por el entorno. Cuando un agente se reanudó, la cifra es acumulada.

| Rol | Agentes | Tokens aprox. | Tiempo aprox. |
|---|---|---|---|
| Implementadores (incluye correcciones y la ronda final) | 5 | 435k | 7 min |
| Revisiones por tarea y re-revisiones | 8 | 590k | 4 min |
| Revisión final (Opus) | 1 | 123k | 2,5 min |
| **Total** | **14** | **≈1,15 M** | **≈13 min** |

- **Costo fijo.** Cada agente arranca con unos 60–65k tokens de contexto base, aunque haga una sola lectura; una re-revisión de documentación con Haiku usó 65k con una herramienta. Alrededor del 75 % del total es ese costo fijo.
- **No medido.** No se registró el consumo de la sesión coordinadora. La comparación con la ejecución directa es una estimación.

## 4. Eficacia: qué encontró cada control

| Control | Hallazgo | Gravedad |
|---|---|---|
| Revisión de la Tarea 3 | Una respuesta 200 con cuerpo inválido se mostraba como "No hay empleados", sin error | Importante |
| Revisión de la Tarea 3 | La ruta de error y "Reintentar" del hook no tenía tests | Importante |
| Revisión de la Tarea 4 | La documentación decía "todas las cifras" y "cerrado" sin que fuera cierto | Importante (documentación) |
| **Prueba en el navegador (coordinador)** | Con un error tras cambiar de filtro, las tarjetas mostraban datos del filtro anterior con la etiqueta del nuevo (86.711 bajo "Plaza Campestre") | Importante. La revisión de la Tarea 3 lo había clasificado como menor |
| Prueba en el navegador | "Nómina quincenal" suma el básico de empleados inactivos | 🔴, previo a HU-13 (pasó a HU-13.3) |
| Prueba en el navegador | Mensaje del 400 en inglés para `year=abc` | Menor |
| **Revisión final (Opus)** | El mismo problema de las tarjetas ocurría también al cargar y en la primera carga, y con cualquier filtro | Importante |
| Revisión final (Opus) | Las gráficas no tenían estado de error, aunque el diseño lo exigía | Importante |
| Revisión final (Opus) | Las filas de la tabla y el total usaban fuentes distintas; el resumen confiaba en que la API filtrara por sede | Menor |

## 5. Conclusión

- **Lo más rentable:** la revisión final con Opus y la prueba en el navegador. Entre las dos encontraron los dos defectos que habrían mostrado cifras equivocadas al gerente.
- **Lo menos rentable:** las revisiones por tarea con Haiku sobre documentación. Costaron unos 200k tokens y solo encontraron problemas de redacción.
- **Recomendación** para planes de 3 a 5 tareas encadenadas:
  1. Implementar de forma directa.
  2. Hacer una sola revisión final con el modelo más capaz.
  3. Hacer siempre la prueba en el navegador con un cuadre a mano.

  Los subagentes por tarea compensan cuando las tareas son independientes, o cuando el contexto de la sesión coordinadora corre riesgo de agotarse.

## 6. Verificación final

- **Calidad automática** (commit `157219b`): 245 tests (36 archivos), `tsc` sin errores, lint 0 errores (23 avisos) y build correcto.
- **Prueba en el navegador**, con Postgres local en Docker y datos de prueba:
  - **Q2 de diciembre, todas las sedes:** 1.762.164 = básico 1.675.453 + suplementario 86.711. Coincide con el cálculo a mano, el Excel y la nómina quincenal.
  - **Filtro CC Viva:** 1.756.328 = 1.675.453 + 80.875. El turno sin sede queda fuera.
  - **Base de datos detenida:** las tarjetas muestran "—", y las gráficas y la tabla muestran la alerta con "Reintentar". Al reintentar se recuperan los datos.
  - **`year=abc`:** responde 400 con "Año inválido".
- El contenedor, el worktree temporal y el servidor del puerto 3100 se eliminaron al terminar.

## 7. Decisiones tomadas durante la ejecución

1. Se añadió `metrics.totalNightHours?` a `EmployeeMetric`.
2. `isExtraDay` se tipó como booleano, sin `null`, porque el modal de edición espera `boolean | undefined`.
3. "Con turnos en este periodo" cuenta también a inactivos y visitantes. Con el filtro de Plaza muestra "0 activos / 2 con turnos".
4. `ExecutiveAnalyticsDashboard` recibe el resumen ya calculado (`summary`); la sede principal es `byLocation[0]`.
5. La prueba en el navegador y Trello los hizo el coordinador, no un subagente.
6. La segunda ronda de documentación esperó a la prueba E2E para registrar sus resultados.
7. En el backlog, el aislamiento por empresa se citó como HU-01, porque HU-00 solo existe en Trello.

## 8. Detalles menores aplazados

- Indicadores inventados ("+3.4%", "100% Planta", "CST 2026", "Supervisado") y colores `slate-*` en el bloque de indicadores de `ExecutiveAnalyticsDashboard`, que `/admin` no muestra.
- Tres avisos de memoización del React Compiler en `useAdminConsolidated` (falsos positivos); `retry` sin memoizar.
- JSX de las gráficas sin reindentar.
- Tests:
  - el test de cuerpo inválido usa `{ unexpected: true }`, no un cuerpo vacío;
  - la aserción de horas festivas en el test de la ruta es débil;
  - faltan tests de los filtros `locationId` y `role` en la ruta.
- `shiftsCount` de la API cuenta los turnos DESCANSO (ninguna tarjeta lo usa).
- Con salario ≤ 0, el motor devuelve 0 horas.
- El commit intermedio `d898edd` no compila por sí solo; el último sí.

## 9. Trello (2026-12-18, noche)

| Tarjeta | Cambio |
|---|---|
| HU-13 Dashboard gerencial | In Progress → **Review**, con un comentario del avance y la verificación |
| HU-13.1 Filtros del dashboard en la URL | Nueva, en Product Backlog |
| HU-13.2 Selector de periodo único con "Nómina quincenal" | Nueva, en Product Backlog |
| HU-13.3 Nómina quincenal suma el básico de empleados inactivos | Nueva, en Product Backlog, arriba, prioridad alta. Requiere decisión con el asesor laboral |
| HU-13.4 Perfil 360 con el motor de nómina | Nueva, en Product Backlog |

## 10. Limitaciones

- **Datos de prueba:** la prueba se hizo en una base local con datos sembrados, no en Supabase.
- **Diciembre:** solo se verificó Q2 de diciembre de 2026.
- **Costo:** las cifras son las que reportó el entorno de cada subagente, no una facturación.
