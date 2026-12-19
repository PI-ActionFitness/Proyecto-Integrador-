import bcrypt from 'bcryptjs';
import { describe, expect, it } from 'vitest';
import { BcryptPasswordHasher } from './bcrypt-password-hasher.js';

describe('BcryptPasswordHasher', () => {
  const hasher = new BcryptPasswordHasher();

  it('genera hash bcrypt de coste 12 verificable', async () => {
    const hash = await hasher.hash('Clave-Segura1');
    expect(bcrypt.getRounds(hash)).toBe(12);
    expect(await bcrypt.compare('Clave-Segura1', hash)).toBe(true);
    expect(await bcrypt.compare('otra', hash)).toBe(false);
  });

  it('compare: verdadero y falso', async () => {
    const hash = await hasher.hash('Clave-Segura1');
    expect(await hasher.compare('Clave-Segura1', hash)).toBe(true);
    expect(await hasher.compare('otra', hash)).toBe(false);
  });

  it('compare con hash null devuelve false y tarda como una comparación real', async () => {
    const hash = await hasher.hash('Clave-Segura1');
    const t0 = performance.now();
    await hasher.compare('Clave-Segura1', hash);
    const real = performance.now() - t0;
    const t1 = performance.now();
    expect(await hasher.compare('Clave-Segura1', null)).toBe(false);
    const dummy = performance.now() - t1;
    // Mismo coste (12): tolerancia amplia para no fallar por ruido del equipo.
    expect(dummy).toBeGreaterThan(real * 0.4);
  });

  it('verifica hashes heredados de coste menor', async () => {
    const legacy = await bcrypt.hash('heredada', 10);
    expect(await hasher.compare('heredada', legacy)).toBe(true);
  });
});
