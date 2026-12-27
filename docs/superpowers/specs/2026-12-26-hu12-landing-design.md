# HU-12 — Landing comercial de Nomiflex

Fecha: 2026-12-26 · Rama: `feature/landing-page` (desde `origin/frontend` 0afe4b5) · Tarjeta: https://trello.com/c/rpDnUnN4

Estado: propuesta visual A aprobada. Sustituye a la primera versión, "Un día en el gimnasio", descartada por tener demasiada información, colores poco llamativos y ninguna foto.

## Intención

La gerencia de un gimnasio entiende en segundos qué hace Nomiflex y puede registrar su gimnasio. La página debe verse profesional, creativa y llamativa.

## Principios

- Muy poco texto: tres secciones (portada, funciones y planes).
- Fotos reales de gimnasio; celeste en claro y azul oscuro en oscuro, con amarillo de acento. Ver `docs/design/visual-system.md`, "Páginas públicas".
- Nada inventado: ni precios, ni clientes, ni funciones que la app no tenga (aprobación de horas extra, nómina separada por sede, aislamiento entre gimnasios).

## La página

| Sección | Contenido |
|---|---|
| Portada | "Cada turno, bien pagado.", "Turnos y nómina para gimnasios en Colombia.", botón "Registrar mi gimnasio" y foto dentro de las tres barras del logo |
| Funciones | "De la primera clase al día de pago": 6:00 a. m. empieza el turno, 7:00 p. m. entra el recargo nocturno, día 15 cierra la quincena |
| Planes | Una sede, De 2 a 5, 6 o más; "Precio por definir" y botón de registro |
| Pie | Enlaces de producto y de cuenta, y el nombre Nomiflex a todo el ancho |

Único movimiento: las barras entran una tras otra al cargar. Se desactiva con movimiento reducido.

## Registro de empresa (`/registrar-gimnasio`)

- Un formulario con tres grupos: gimnasio (razón social, NIT con dígito de verificación, ciudad y teléfono opcionales), administrador (correo y contraseña) y primera sede (nombre y centro de costo).
- Validación en cliente con las mismas reglas del backend. El backend conserva la última palabra.
- El navegador llama directamente al backend. Un intermediario en Next haría que todos los registros compartieran una IP y el límite de 5 cada 15 minutos.
- Variable `NEXT_PUBLIC_API_URL` (por ejemplo `http://localhost:3001`). Sin ella, la página dice que el registro todavía no está disponible y no muestra el formulario. **(propuesta)**
- Errores visibles sin perder lo escrito: 400, 409 (NIT o correo repetido), 429, 500 y fallo de red.

### Límite importante: registrar no da acceso todavía

El backend crea un administrador sin PIN, y la app Next rechaza a los administradores sin PIN. Por eso un gimnasio nuevo **se registra, pero no puede entrar a la app actual**. La pantalla final lo dice y no enlaza al login: "Tu gimnasio quedó registrado. Todavía no puedes iniciar sesión: estamos habilitando el acceso para gimnasios nuevos."

🔴 **No activar en producción ni asignar PIN a esos administradores** hasta que la app aísle los datos por empresa. Hoy la app consulta sin filtrar por empresa:

- un administrador de otro gimnasio con PIN vería la nómina de Action Fitness;
- la sede de cada gimnasio registrado aparecería en las listas de sedes de Action Fitness si comparten base de datos.

Desarrollo y demo: backend con base de datos local. Producción: `NEXT_PUBLIC_API_URL` sin definir hasta que Santiago y Yesid confirmen el aislamiento.

## Alternativas consideradas

- **A. Azul y amarillo (elegida):** llamativa y profesional, parte de los colores del logo. El azul eléctrico `#0f4dff` inicial se descartó después: ahora cada tema tiene su propio azul.
- **B. Naranja y negro:** foto a pantalla completa, estilo afiche deportivo.
- **C. Violeta y verde lima:** bloques de color, la más alejada de la marca.
- **Demo por WhatsApp o correo en lugar del registro:** no hay contacto definido y no cumple del todo el criterio.
