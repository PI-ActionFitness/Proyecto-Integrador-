# Guía: husky en el backend (git hooks)

Para: equipo backend (nivel junior). Decisión de Yesid Palacio, 2026-12-20.

## 1. Qué es y para qué sirve

Git puede ejecutar scripts automáticos en ciertos momentos; se llaman **hooks** (ganchos). Husky guarda esos scripts dentro
del repositorio (`backend/.husky/`) y los activa solo con `npm install`, así todo el equipo tiene las mismas revisiones.

| Momento | Hook | Qué revisa | Si falla |
|---|---|---|---|
| `git commit` (antes del mensaje) | `pre-commit` | ESLint `--fix` y Prettier, **solo** sobre los `.ts` de `backend/` que van en el commit (lint-staged) | No se crea el commit |
| `git commit` (después del mensaje) | `commit-msg` | Que el mensaje siga Conventional Commits: `tipo(scope): descripción` | No se crea el commit |
| `git push` | `pre-push` | `npm run lint`, `npm run test` y `npm run build` si lo que se publica cambia `backend/` | No se publica nada |

Los tres hooks **no hacen nada** si el commit o el push no toca `backend/` (por ejemplo, un commit del frontend).

## 2. Instalación en una máquina nueva

1. Tener **Node 24** y **Git for Windows completo** (no MinGit: los hooks necesitan `bash`; con MinGit fallan con `code 127`).
2. `cd backend` y `npm install` (o `npm ci`). El script `prepare` ejecuta `cd .. && husky backend/.husky`.
3. Comprobar: `git config --get core.hooksPath` debe mostrar `backend/.husky/_`.

Después de un `git pull` que traiga husky por primera vez, hay que volver a hacer `npm install` en `backend/`.

## 3. Mensajes de commit válidos

```
feat(HU-05): registro de colaboradores
fix(HU-3.1): PATCH con null devuelve 400
docs(backend): cierre de sesión 2026-12-20
build(—): husky, lint-staged y commitlint
```

- Tipos: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `build`, `ci`, `perf`, `style`, `revert`.
- El título (primera línea) tiene máximo **100 caracteres**.
- El scope (entre paréntesis) puede ir en mayúsculas (`HU-3.1`, `ADR-004`): esa regla está desactivada en `backend/commitlint.config.js`.

## 4. Archivos, en orden de lectura

1. `backend/package.json`: script `prepare` y bloque `lint-staged` (qué comandos se pasan a los `.ts`).
2. `backend/.husky/pre-commit`, `commit-msg`, `pre-push`: scripts cortos y comentados.
3. `backend/commitlint.config.js`: reglas del mensaje.
4. `backend/.gitattributes`: fuerza finales de línea LF en `.husky/*` (con CRLF de Windows los scripts se rompen).

La carpeta `backend/.husky/_` la genera husky en cada `npm install` y no se sube al repo.

## 5. Problemas frecuentes

- **`/usr/bin/env: 'bash': No such file or directory` (code 127):** tienes MinGit. Instala Git for Windows completo.
- **`npx` o `node` no encontrado:** abre una terminal nueva (o reinicia VS Code) después de instalar Node.
- **Prettier marca todos los archivos con `--check`:** son los finales de línea CRLF de Windows (`core.autocrlf=true`); en el repo todo está en LF. lint-staged solo toca los archivos del commit.
- **Saltarse los hooks (`--no-verify`):** no se hace salvo emergencia acordada con el compañero; si se usa, ejecutar a mano `npm run lint`, `npm run test` y `npm run build`.

## 6. Glosario

- **Hook:** script que git ejecuta automáticamente en un momento (commit, push...).
- **Staged / área de preparación:** archivos que añadiste con `git add` y que entrarán en el próximo commit.
- **lint-staged:** herramienta que ejecuta comandos solo sobre los archivos staged.
- **commitlint:** herramienta que revisa el texto del mensaje de commit.
- **Conventional Commits:** convención `tipo(scope): descripción` que el equipo ya usa.
