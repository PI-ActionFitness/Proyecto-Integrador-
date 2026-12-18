import { execSync } from 'node:child_process';
import 'dotenv/config';

/**
 * Prepara la BD de pruebas: aborta si no es local y *_test, y aplica todas las migraciones desde cero
 * (prisma migrate reset). Sin TEST_DATABASE_URL no hace nada y las pruebas se saltan.
 */
export default function setup(): void {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    console.warn('[test:int] TEST_DATABASE_URL no definida: pruebas de integración omitidas.');
    return;
  }
  const parsed = new URL(url);
  const dbName = parsed.pathname.replace('/', '');
  const isLocal = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(parsed.hostname);
  if (!isLocal || !dbName.endsWith('_test')) {
    throw new Error('TEST_DATABASE_URL debe apuntar a una BD local cuyo nombre termine en _test');
  }
  execSync('npx prisma migrate reset --force', {
    stdio: 'inherit',
    env: { ...process.env, DIRECT_URL: url, DATABASE_URL: url },
  });
}
