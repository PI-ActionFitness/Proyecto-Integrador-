# Sistema visual implementado

**Fuente inspeccionada:** `src/app/globals.css` en `frontend @ 7ee22d738c54`. Este documento describe el CSS existente, no una propuesta nueva.

## Identidad visual base

| Uso | Valor |
|---|---|
| Azul de marca | `#1263aa` |
| Hover azul | `#185890` |
| Ámbar de acento | `#F59E0B` |
| Marrón de superficies oscuras | `#302b27` |
| Verde monetario base | `#517a54` |
| Texto principal claro | `#302b27` |
| Fondo claro | `#f7f7f6` |
| Superficie clara | `#ffffff` |

## Temas

El archivo define variables CSS en `:root` para el tema claro y en `[data-theme="dark"]` para el tema oscuro. Los componentes deben consumir los tokens semánticos, no duplicar valores hexadecimales por componente.

## Tokens semánticos expuestos a Tailwind

El bloque `@theme inline` conecta variables CSS con utilidades semánticas, entre ellas:

| Token semántico | Propósito |
|---|---|
| `canvas` | Fondo general de página. |
| `surface` / `surface-2` | Superficies y niveles de elevación. |
| `line` / `line-strong` | Bordes y separadores. |
| `ink` / `ink-2` / `ink-3` | Jerarquía de texto. |
| `accent` / `accent-hover` / `accent-soft` | Acciones y marca. |
| `money` / `money-soft` | Valores monetarios positivos. |
| `alert` / `alert-soft` | Estados de error. |
| `live` / `live-ink` / `live-soft` | Estados de atención. |
| `shell` y variantes | Navegación y estructura de aplicación. |

Ejemplos de clases: `bg-canvas`, `bg-surface`, `text-ink`, `bg-accent`, `text-money`, `bg-shell`.

## Reglas para cambios de UI

1. Revisar primero los tokens existentes antes de introducir colores o escalas nuevas.
2. Preferir las utilidades semánticas en componentes nuevos.
3. Mantener consistencia entre tema claro y oscuro.
4. No inferir accesibilidad solo por la existencia de tokens: validar contraste y estados de foco en los componentes reales.
5. Una modificación a la identidad visual debe actualizar este documento y la auditoría visual correspondiente.

## Alcance pendiente

Esta inspección confirma la estructura de tokens en `globals.css`, pero no constituye una auditoría visual completa ni una medición de contraste WCAG. Para eso se debe revisar el DOM/renderizado y los componentes en uso.
