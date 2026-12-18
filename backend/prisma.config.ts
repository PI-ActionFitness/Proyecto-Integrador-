import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Solo para migraciones/CLI. En local DIRECT_URL = DATABASE_URL. Si falta (p. ej. en CI al generar
// el cliente) se usa cadena vacía: `prisma generate` no se conecta.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DIRECT_URL ?? '' },
});
