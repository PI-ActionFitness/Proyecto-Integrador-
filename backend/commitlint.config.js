// Reglas para el mensaje de commit (hook commit-msg de husky).
// Base: Conventional Commits -> "tipo(scope): descripción", p. ej. "feat(HU-3.1): gestión de sedes".
// Tipos válidos: feat, fix, docs, refactor, test, chore, build, ci, perf, style, revert.
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // El equipo usa el código de la historia o del ADR como scope (HU-3.1, ADR-004), en mayúsculas.
    // La regla estándar exige minúsculas, así que se desactiva.
    'scope-case': [0],
  },
};
