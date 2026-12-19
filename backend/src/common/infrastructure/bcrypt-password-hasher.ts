import { Injectable } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { PasswordHasher } from '../application/password-hasher.js';

const COST = 12;
// Hash bcrypt de coste 12 de un valor descartado: no es un secreto, solo iguala el tiempo de compare.
const DUMMY_HASH = bcrypt.hashSync('nomiflex-dummy-password', COST);

@Injectable()
export class BcryptPasswordHasher extends PasswordHasher {
  hash(plain: string): Promise<string> {
    return bcrypt.hash(plain, COST);
  }

  async compare(plain: string, hash: string | null): Promise<boolean> {
    const result = await bcrypt.compare(plain, hash ?? DUMMY_HASH);
    return hash !== null && result;
  }
}
