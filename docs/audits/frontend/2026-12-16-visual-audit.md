> **Migración documental (2026-12-17):** auditoría/propuesta trasladada desde `docs/audits/2026-12-16-auditoria-visual.md`. Se conserva su fecha y alcance originales; esta copia no representa una nueva auditoría ni una revalidación del estado actual.

# Auditoría visual y de accesibilidad — Action Fitness

- **Fecha:** 2026-12-16
- **Rama:** `frontend` @ `7e8ed18` + cambio sin commit en `globals.css` (E0.5)
- **Alcance:** solo lectura de `src/app/globals.css` y de los 60 archivos `.ts/.tsx` de `src/` (sin `generated`). No se modificó código de la app.
- **Método:** skills `design-system` (modo auditoría, 10 dimensiones y detección de "AI slop") y `accessibility` (WCAG 2.2). Conteos con scripts sobre el código fuente; contrastes calculados con la fórmula WCAG 2.x a partir de los tokens, componiendo los colores `rgba` sobre su superficie real.
- **Reemplaza a:** `auditoria-sistema-visual.txt` (2026-12-15), que describe la marca como violeta y ya no corresponde al código.
- **Restricción:** la paleta no se cambia (CLAUDE.md §6). Las propuestas de color de la sección 5 son ajustes de luminosidad derivados de colores que ya existen en la paleta, y requieren aprobación.

- **Estado (2026-12-16, rediseño Nomiflex):** V1, V5, V6, V8 y V10 corregidos en `globals.css` y `layout.tsx`; V9 y V13 mitigados con reglas globales. Siguen abiertos V7, V11 (parcial), V12, V14 y V15. **2026-12-17:** V2 y V3 corregidos; V4 parcial (botones de cierre de modales con nombre). Detalle en `docs/design/2026-12-16-rediseno-nomiflex.md`.

---

## 1. Resumen

El sistema de tokens está bien planteado: los dos temas están completos, los gráficos usan `var(--chart-*)` y solo hay **1 color hex** escrito directamente en los componentes. Los problemas están en tres sitios:

1. **El puente con Tailwind es frágil.** Los nombres de Tailwind se reasignan a tokens (`amber` = azul de marca) y hay más de 30 reglas de parche. Los tonos que no tienen reasignación caen en la paleta por defecto de Tailwind: hay **29 usos**, y en modo oscuro algunos son prácticamente invisibles (1,03:1).
2. **Accesibilidad de interacción.** Ninguno de los 9 modales declara `role="dialog"`, ni atrapa el foco, ni se cierra con Escape. Las notificaciones (toasts) no se anuncian a lectores de pantalla. Hay botones de solo icono sin nombre accesible.
3. **Tipografía.** Inter no se carga, y hay **273 textos de menos de 12 px** con valores arbitrarios (9, 10 y 11 px).

**Puntuación global: 5,0 / 10.** Ninguna dimensión es crítica en el sentido de CLAUDE.md (seguridad, pérdida de datos o cálculos), pero hay **mensajes de error ilegibles en modo oscuro** dentro del flujo de registro de turnos.

---

## 2. Puntuación por dimensión

| # | Dimensión | Nota | Evidencia principal |
|---|---|---|---|
| 1 | Consistencia de color | 6 | Tokens completos en ambos temas y 1 solo hex en componentes (`app/page.tsx`, `text-[#302b27]`). En contra: nombres invertidos (`amber-*` es azul), 29 clases que caen en la paleta por defecto y más de 30 reglas de parche |
| 2 | Jerarquía tipográfica | 4 | Inter no se carga: no hay `next/font` ni `@import`, así que el texto cae en la sans-serif del sistema. Tamaños usados: `text-[10px]` ×139, `text-[11px]` ×123, `text-[9px]` ×11, `text-xs` ×278 frente a `text-base` ×16. No hay escala propia |
| 3 | Ritmo de espaciado | 6 | Se usa la escala de Tailwind. Los valores arbitrarios son casi todos de texto; en espaciado solo aparecen `w-[95vw]` y `max-h-[90vh]` en modales. `.page-shell` usa `clamp()` |
| 4 | Consistencia de componentes | 4 | No hay componentes base (Button, Modal, Card…). Cada uno de los 9 modales tiene su propia implementación. Hay 7 variantes de `rounded` (`xl` ×193, `lg` ×78, `full` ×44, `rounded` ×37, `2xl` ×28, `md` ×10, `3xl` ×1) |
| 5 | Comportamiento responsive | 5 | `overflow-x-auto` en 7 tablas y modales con `w-[95vw]`. **No se verificó en ejecución** (ver §6) |
| 6 | Modo oscuro | 5 | Los tokens son completos. Pero el tema se aplica en un `useEffect` del Navbar (`Navbar.tsx:18-24`), lo que causa un parpadeo claro→oscuro; no respeta `prefers-color-scheme`; y las fugas de color son ilegibles (§3) |
| 7 | Animación | 6 | Hay 122 transiciones con propósito. 36 clases `animate-in` no hacen nada porque falta el plugin. No hay ninguna regla `prefers-reduced-motion` |
| 8 | Accesibilidad | 3 | Modales sin semántica ni foco, `aria-live` ×0, `sr-only` ×0, `scope` en `<th>` ×0 (de 55), bordes de input en 1,34:1, varios pares de texto por debajo de 4,5:1 (§3 y §4) |
| 9 | Densidad de información | 5 | Es adecuada para un dashboard operativo, pero se apoya en textos de 9 a 11 px. Las cifras usan `font-mono` (×114) en vez de `tabular-nums` (×0) |
| 10 | Pulido | 6 | 147 estados `hover:`, 61 `disabled`, unos 124 puntos con estados de carga o vacío. El anillo de foco global está bien resuelto (`globals.css:414-425`) |

### Detección de "AI slop": baja
- Gradientes: 3. El brillo ámbar del navbar (`globals.css:405`), `via-orange-400` en login y registro, y el relleno del gráfico de turnos nocturnos. Son moderados y con intención.
- `backdrop-blur` ×14: se usa en overlays de modal, no como tarjetas de vidrio decorativas.
- No hay degradados morado-azul: `purple-*` está reasignado a la marca.
- Lo que sí delata plantilla: uso intensivo de `font-black` y de textos diminutos en mayúsculas.

---

## 3. Fugas a la paleta por defecto de Tailwind (verificado)

Una clase solo usa los tokens si su tono aparece en `@theme inline` (`globals.css:130-210`) o en una regla de parche. Si no aparece en ninguno de los dos, Tailwind aplica su color original. Hay **29 usos**:

| Clase | Usos | Dónde | Efecto en modo oscuro |
|---|---|---|---|
| `text-red-900` | 6 | `WorkLogForm.tsx:612,615,718`, `QuincenalPayrollView.tsx:462`, `login/page.tsx:212`, `register/page.tsx:163` | Sobre `bg-red-50` (danger-soft compuesto, `#4f2e30`): **1,19:1**. El error de validación del formulario de turnos y el error de login quedan **ilegibles** |
| `text-emerald-900` / `-950` | 5 | `QuincenalPayrollView.tsx:461,478,527`, `PayrollPeriodControlBar.tsx:33`, `BulkEmployeeUploadModal.tsx:147` | Sobre `bg-emerald-50`: **1,03:1** y **1,51:1**. El estado del periodo de nómina es ilegible |
| `text-sky-700`, `text-teal-700`, `text-sky-600` | 3 | `WorkLogTable.tsx:74,80`, `EmployeeProfile360Modal.tsx:233` | 2,39:1 y 2,61:1 sobre la superficie |
| `border-orange-200`, `border-sky-200`, `border-teal-200` | 5 | `WorkLogTable.tsx:63,74,80`, `EmployeeConsolidatedTable.tsx:66`, `page.tsx:83` | Bordes claros que no siguen el tema |
| `ring-red-200` | 3 | `NewEmployeeModal.tsx:96,114,148` | Anillo rosa claro fijo |
| `via-orange-400`, `bg-orange-400`, `bg-cyan-500/10`, `shadow-*-950/20` | 7 | login, registro, landing, `ExecutiveAnalyticsDashboard.tsx:380`, `ToastProvider.tsx:53,55` | El naranja de Tailwind (`#ff8904`) no es el ámbar de marca (`#f59e0b`) |

**Causa de fondo:** una utilidad con nombre de color "normal" puede o no estar reasignada, y nada lo advierte. Es el hallazgo que motiva E4.1 (utilidades semánticas: `text-danger`, `bg-danger-soft`, `text-money`…).

---

## 4. Contraste WCAG de los tokens

Umbrales: texto 4,5:1 (SC 1.4.3) y componentes de interfaz o foco 3:1 (SC 1.4.11).

| Tema | Par | Ratio | Resultado |
|---|---|---|---|
| Claro | Texto primario sobre canvas | 13,06 | ✅ |
| Claro | Marca `#1263aa` sobre blanco / blanco sobre botón de marca | 6,19 | ✅ |
| Claro | Verde dinero `#4c6e4d` sobre blanco | 5,76 | ✅ |
| Claro | Anillo de foco `#ba7c13` sobre canvas | 3,28 | ✅ |
| Claro | `--text-muted` sobre hover ámbar `#fdefd8` | 4,40 | ❌ por poco |
| Claro | `--color-danger` sobre `--color-danger-soft` | 3,91 | ❌ |
| Claro | **Ámbar `#f59e0b` como texto** (`text-orange-600/700`: 5 usos en `page.tsx`, `WorkLogTable.tsx` y `EmployeeConsolidatedTable.tsx`) | 2,15 | ❌ |
| Claro | **Borde de input `#e8ddcb` sobre blanco** | 1,34 | ❌ Los campos no tienen un límite perceptible |
| Oscuro | Texto primario sobre superficie | 12,75 | ✅ |
| Oscuro | Verde dinero `#63d471` / cian de marca | 7,45 / 11,45 | ✅ |
| Oscuro | Anillo de foco ámbar sobre canvas | 7,08 | ✅ |
| Oscuro | `--text-secondary` sobre superficie elevada `#45403d` | 4,42 | ❌ por poco |
| Oscuro | `--text-muted` sobre superficie elevada / hover | 3,61 / 3,36 | ❌ |
| Oscuro | `--color-danger` `#f43f5e` sobre superficie / sobre danger-soft | 3,81 / 3,24 | ❌ |
| Oscuro | Borde de input `#55514e` sobre superficie | 1,78 | ❌ |

---

## 5. Hallazgos

### 🔴 Críticos
Ninguno según la definición de CLAUDE.md (seguridad, pérdida de datos o cálculos financieros).

### 🟠 Importantes

| ID | Hallazgo | Archivos |
|---|---|---|
| V1 | Mensajes de error y estados de nómina ilegibles en modo oscuro (1,03 a 1,19:1), por fugas a la paleta por defecto | §3 |
| V2 | Ninguno de los 9 modales tiene `role="dialog"`, `aria-modal`, foco atrapado, cierre con Escape ni devolución del foco al cerrar (SC 2.1.2 y 2.4.3) | `*Modal.tsx`, `EmployeeProfile360Modal.tsx` |
| V3 | Las notificaciones (toasts) y los errores dinámicos no se anuncian: 0 usos de `aria-live` o `role="status"`/`"alert"` (SC 4.1.3) | `ToastProvider.tsx`, formularios |
| V4 | Botones de solo icono sin nombre accesible. Ejemplos verificados: cerrar modal (`NewEmployeeModal.tsx:78`, sin `aria-label` y objetivo de 24 px justos) y borrar búsqueda (`admin/page.tsx:173`, solo `title` y unos 18 px, **por debajo del mínimo de 24 px** de SC 2.5.8). El buen ejemplo está en `WorkLogTable.tsx:195`: `aria-label` y 44 px | varios |
| V5 | Límites de los inputs en 1,34:1 (claro) y 1,78:1 (oscuro), por debajo del 3:1 de SC 1.4.11 | `globals.css:25,83` |
| V6 | Ámbar usado como texto (2,15:1), danger sobre danger-soft (3,91:1) y textos muted y secondary en oscuro por debajo de 4,5:1 | §4 |
| V7 | Puente frágil entre Tailwind y los tokens: `amber` es azul, más de 30 reglas de parche que dependen de la especificidad y del orden de capas, y nada advierte cuando un tono no está reasignado | `globals.css:130-402` |
| V8 | Inter no se carga: la marca tipográfica no existe en ejecución | `layout.tsx`, `globals.css:221` |

### 🟢 Mejoras

- V9: 273 textos de 9 a 11 px. Conviene una escala con mínimo de 11 px para metadatos y de 12 a 13 px para datos de tabla.
- V10: el tema se aplica después de la hidratación y produce parpadeo; tampoco respeta `prefers-color-scheme`.
- V11: no hay `prefers-reduced-motion`; hay 36 `animate-in` sin efecto.
- V12: 55 `<th>` sin `scope` y solo 7 `htmlFor` para todos los formularios (falta verificar uno por uno si cada input tiene su label).
- V13: cifras en `font-mono` en vez de `tabular-nums` con la fuente de marca.
- V14: siete radios de borde distintos; falta definir 2 o 3 en tokens.
- V15: código muerto: `tailwind.config.cjs`, `public/test.css`, `auditoria-sistema-visual.txt` obsoleto.

---

## 6. Supuestos no verificados

- **No se ejecutó la app.** El responsive (dimensión 5), el parpadeo del tema y el orden de foco real se dedujeron del código. Habría que confirmarlos con Lighthouse o axe y capturas en 375, 768 y 1440 px.
- La detección de botones de solo icono es heurística; solo se citan los casos revisados a mano.
- Los equivalentes hex de los colores por defecto de Tailwind 4 (definidos en `oklch`) son aproximados; el orden de magnitud de los contrastes no cambia.
- Se asume que las reglas sin capa de `globals.css` ganan a las utilidades de `@layer utilities`. Por eso `outline-none` (×51) no anula el anillo de foco global; conviene confirmarlo en el navegador.

---

## 7. Propuestas sin cambiar la paleta (requieren aprobación)

Los valores se derivan mezclando colores que ya están en la paleta (con el marrón `#302b27` o el texto claro `#f5f4f4`), igual que se hizo con `--border-focus`. Son **tokens nuevos o ajustes de luminosidad**, no colores nuevos.

| Token | Valor propuesto | Contraste obtenido |
|---|---|---|
| `--color-warning-text` (claro, nuevo) | `#926419` (ámbar + 50 % de marrón) | 5,17 sobre blanco · 4,58 sobre warning-soft |
| `--border-input` (claro, nuevo) | `#958d81` (borde sutil + 45 % de marrón) | 3,28 sobre blanco |
| `--text-muted` (claro) | `#706d6a` (+3 % de marrón) | ≥ 4,53 sobre todas las superficies |
| `--color-danger-text` (claro, nuevo) | `#cc1f44` (danger + 12 % de marrón) | 4,55 sobre danger-soft |
| `--color-danger-text` (oscuro, nuevo) | `#f9768a` (danger hacia `#fda4af`) | 4,52 sobre danger-soft |
| `--border-input` (oscuro, nuevo) | `#787573` | 3,06 sobre la superficie |
| `--text-muted` / `--text-secondary` (oscuro) | `#b4b2b0` / `#b4b2b1` | ≥ 4,50 |

**Trade-off:** en modo oscuro, muted y secondary se vuelven casi idénticos, así que se pierde un nivel de jerarquía. La alternativa es mantener muted solo para texto grande (≥ 18,66 px en negrita, umbral de 3:1) o reservarlo para elementos no esenciales.

### Orden sugerido (se integra en la Etapa 4 de la baseline)
1. **E4.0, accesibilidad bloqueante (nuevo, antes de E4.1):** corregir las 29 fugas (V1) usando clases ya reasignadas, `aria-live` en `ToastProvider` (V3) y `aria-label` y objetivos de 24 px en botones de icono (V4). Son cambios pequeños, de bajo riesgo y sin tocar tokens.
2. **E4.1:** utilidades semánticas en `@theme` más los tokens de la tabla anterior (V5, V6, V7), con migración gradual.
3. **E4.2:** Inter con `next/font` y un script de tema antes de la hidratación (V8, V10).
4. **E4.3:** un componente `Modal` accesible (dialog, foco atrapado, Escape, devolución del foco) que sustituya a las 9 implementaciones (V2), y `Button`/`IconButton`, que exige `aria-label`.
5. **E4.4:** escala tipográfica y de radios, `prefers-reduced-motion` y limpieza de código muerto (V9, V11, V14, V15).

Validación propuesta para cada paso: axe o Lighthouse en `/login`, `/dashboard` y `/admin` en ambos temas, más un test que falle si aparece una clase de color sin reasignar (se puede reutilizar el script de esta auditoría).
