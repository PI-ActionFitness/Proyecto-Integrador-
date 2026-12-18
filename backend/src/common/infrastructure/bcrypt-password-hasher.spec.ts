import bcrypt from 'bcryptjs';
import { describe, expect, it } from 'vitest';
import { BcryptPasswordHasher } from './bcrypt-password-hasher.js';

describe('BcryptPasswordHasher', () => {
  it('genera hash bcrypt de coste 12 verificable', async () => {
    const hash = await new BcryptPasswordHasher().hash('Clave-Segura1');
    expect(bcrypt.getRounds(hash)).toBe(12);
    expect(await bcrypt.compare('Clave-Segura1', hash)).toBe(true);
    expect(await bcrypt.compare('otra', hash)).toBe(false);
  });
});
