> **Migración documental (2026-12-17):** auditoría/propuesta trasladada desde `docs/design/2026-12-16-rediseno-nomiflex.md`. Se conserva su fecha y alcance originales; esta copia no representa una nueva auditoría ni una revalidación del estado actual.

# Rediseño Nomiflex: marco multi-gimnasio sobre la paleta actual

- **Fecha:** 2026-12-16
- **Rama:** `frontend`
- **Estado:** experimento aplicado a los componentes reales. La paleta de `globals.css` no cambia.
- **Relacionado:** `docs/baseline/2026-12-16-auditoria-baseline.md` (Etapa 4) y `docs/audits/2026-12-16-auditoria-visual.md`.

## Decisión de marca

- **Nomiflex** es la plataforma (el producto).
- **Action Fitness** es el primer gimnasio cliente y aparece como el espacio de trabajo activo.
- El gimnasio activo sale de `src/lib/tenant.ts` (`CURRENT_TENANT`). Es un valor fijo hasta la Etapa 5 (`Organization` + `Membership`), que lo sustituirá por la organización de la sesión. Ningún componente escribe el nombre a mano.

## Qué cambió

### Marco de la app (`src/components/shell/`)

| Archivo | Responsabilidad |
|---|---|
| `AppShell.tsx` | Barra lateral en las rutas privadas: marca, bloque del gimnasio, navegación por rol, usuario, tema, contraseña y cierre de sesión. En pantallas menores a `lg` se convierte en barra superior con menú desplegable (cierra con Escape o con el fondo). Las rutas `/`, `/login` y `/register` no la muestran. |
| `ThemeToggle.tsx` | `useTheme()` con `useSyncExternalStore` sobre `data-theme`; guarda la elección en `localStorage`. |
| `NomiflexMark.tsx` | Símbolo de la plataforma (tres franjas de turno) y nombre. |
| `index.ts` | Barril con `export *`. |

`src/components/Navbar.tsx` se eliminó: su función pasó a `AppShell`.

### Layout (`src/app/layout.tsx`)

- Inter se carga con `next/font/google` (variable `--font-inter`). Antes no se cargaba.
- Un script en `<head>` aplica el tema guardado, o el del sistema, antes de pintar. Sigue la guía de Next instalada (`node_modules/next/dist/docs/app/guides/preventing-flash-before-hydration.md`). Elimina el parpadeo claro→oscuro.
- `html` y `body` usan `overflow-x: clip` en vez de `hidden`. Con `hidden`, el `body` se volvía un contenedor de scroll y la barra lateral `sticky` no seguía el alto de la pantalla en las páginas largas.

### Páginas

- **`/` (landing):** reescrita para Nomiflex. La pieza principal es una pizarra de turnos de ejemplo con los horarios reales de `constants.ts` y la franja nocturna desde las 19:00. Siguen el proceso en tres pasos, la explicación de varias sedes y las sedes de Action Fitness (de `ACTION_FITNESS_LOCATIONS`).
- **`/login` y `/register`:** marca Nomiflex con "Espacio de trabajo: Action Fitness" y botón de tema; se quitó la barra degradada. El diálogo del PIN usa el nombre del gimnasio.
- **`/admin`:**
  - Cabecera con ruta "Action Fitness / sede", sin el botón de volver.
  - Los indicadores se unificaron en una franja.
  - Las pestañas pasan a subrayado con `aria-pressed`.
  - Se quitaron "→" y "✓" del texto.
- **`/dashboard`:** la misma cabecera y la misma franja de indicadores.

### Sistema visual (`src/app/globals.css`)

- **Utilidades semánticas** para el código nuevo (E4.1): `bg-canvas`, `bg-surface`, `bg-surface-2`, `border-line`, `border-line-strong`, `text-ink`, `text-ink-2`, `text-ink-3`, `bg-accent`, `text-accent-ink`, `text-money`, `text-alert`, `bg-live` y `text-live-ink`, y las del marco: `bg-shell`, `text-shell-ink`, `text-shell-ink-2` y `border-shell-line`.
- **Contraste**, según los tokens propuestos en el audit (V5 y V6): `--border-input`, `--color-warning-text`, `--color-danger-text` y `--text-muted`, más `--text-secondary` en modo oscuro.
- **Tonos que caían en la paleta por defecto de Tailwind** (V1): `red-200/900/950`, `emerald-900/950`, `sky-*`, `teal-*`, `orange-200/400` y `cyan-500` quedan reasignados a tokens.
- **Fallos previos corregidos:**
  - `odd:bg-white` y `hover:bg-white` dejaban filas blancas en modo oscuro.
  - Un `<thead>` con fondo y texto en el mismo elemento quedaba ilegible.
- **Tipografía:**
  - `font-mono` pasa a Inter con dígitos tabulares.
  - `.uppercase` se neutraliza: etiquetas con mayúscula solo al inicio.
  - Mínimo de 11 px para `text-[9px]` y `text-[10px]`.
  - `font-black` baja a 800.
- **Otros ajustes:**
  - `color-scheme` por tema (barras de scroll y controles nativos).
  - Respeto a `prefers-reduced-motion`.
  - Radios un poco más contenidos.

### Ajuste de márgenes y responsive (2026-12-17)

- **`.page-shell`:** márgenes laterales escalonados: 1rem en móvil, 1.5rem desde 40rem, 2rem desde 64rem y 4rem desde 80rem. No hay ancho máximo centrado. La landing deja el `max-w-6xl` y usa el mismo contenedor.
- **`PublicHeader`** (`src/components/shell/PublicHeader.tsx`): cabecera fija de las páginas públicas.
  - Desde `md`, los enlaces van en línea.
  - Por debajo, un menú hamburguesa con los enlaces e "Iniciar sesión" / "Crear cuenta"; se cierra con Escape y devuelve el foco al botón.
- **Menú móvil de la app** (`AppShell`):
  - Se desliza al abrirse. La visibilidad solo se anima al cerrar, para que el foco pueda entrar en cuanto se abre.
  - Al abrir, el foco va a "Cerrar menú". Con Escape o con el fondo, vuelve a "Abrir menú".
  - Bloquea el desplazamiento de fondo y se cierra solo si la ventana pasa a tamaño escritorio.
  - La barra superior móvil incluye el botón de tema.
- **`/dashboard`:** el formulario y la tabla se ponen lado a lado desde `xl`. Entre 1024 y 1280 px, con la barra lateral, quedaban apretados.
- **Franjas de indicadores** (`/admin` y `/dashboard`): en móvil, etiqueta a la izquierda y cifra a la derecha, en menos alto.
- **`WorkLogForm`:** se quitó la etiqueta "Centro de Costos Action Fitness", que repetía la opción del selector y tenía el nombre del gimnasio escrito a mano.
- **Verificado en el navegador** a 390, 768, 1100 y 1440 px, sin desbordamiento horizontal en la landing.

## Trade-offs

- **Neutralizar `.uppercase` y reasignar tamaños en CSS** mejora todos los componentes a la vez sin tocarlos, pero es un parche global. Al migrar cada componente a las utilidades semánticas (E4.1) se deben quitar esas clases del JSX, no depender del parche.
- **El bloque del gimnasio no permite cambiar de gimnasio todavía.** Sin `Organization` no hay a qué cambiar, y un selector falso sería engañoso.
- **Las vistas del panel de gerente siguen siendo pestañas internas.** Llevarlas a la barra lateral exige pasar la vista a la URL (`?vista=`) con un límite de `Suspense`.

## Verificación

- `npm run typecheck`: sin errores. `npm run lint`: sin errores (174 avisos previos). `npm test`: 43/43. `next build`: compila todas las rutas.
- Revisión en el navegador en modo claro, oscuro y a 390 px, contra una copia del proyecto con un Postgres local en Docker (sin tocar la base real).

## Pendiente

- Modales accesibles: diálogo, foco atrapado, Escape y devolución del foco (V2). Al abrir el menú móvil, el foco tampoco se mueve.
- `aria-live` en los toasts (V3).
- Rediseño interno de formularios, tablas y modales: hoy solo heredan los tokens.
- Hallazgo de seguridad para E1.1: las cuentas que crea el autoseed nacen en `PENDING`, así que en una base vacía ni el administrador puede entrar.
