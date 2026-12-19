import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

const infra = ['**/infrastructure/**', '**/infrastructure'];
const pres = ['**/presentation/**', '**/presentation'];
const app = ['**/application/**', '**/application'];
const prisma = ['@prisma/*', '**/generated/**'];
// Librerías de auth y criptografía: solo en infrastructure/presentation (ADR-003).
const authLibs = ['@nestjs/jwt', 'otplib', 'cookie-parser', 'node:crypto', 'crypto'];

const restrict = (patterns) => ({
  'no-restricted-imports': ['error', { patterns: patterns.map((group) => ({ group: [group] })) }],
});

export default tseslint.config(
  { ignores: ['dist/**', 'src/generated/**', 'coverage/**', 'node_modules/**'] },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
  { rules: { '@typescript-eslint/no-explicit-any': 'error' } },
  // Capas (AGENTS 3.2). Specs excluidos de las reglas de capas.
  {
    files: ['src/**/domain/**/*.ts'],
    ignores: ['**/*.spec.ts'],
    rules: restrict([
      '@nestjs/*',
      ...prisma,
      'express',
      'bcryptjs',
      ...authLibs,
      ...app,
      ...infra,
      ...pres,
    ]),
  },
  {
    files: ['src/**/application/**/*.ts'],
    ignores: ['**/*.spec.ts'],
    rules: restrict([...prisma, 'express', 'bcryptjs', ...authLibs, ...infra, ...pres]),
  },
  {
    files: ['src/**/presentation/**/*.ts'],
    ignores: ['**/*.spec.ts'],
    rules: restrict([...prisma, ...infra]),
  },
);
