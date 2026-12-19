import { Global, Module } from '@nestjs/common';
import { PasswordHasher } from '../application/password-hasher.js';
import { BcryptPasswordHasher } from './bcrypt-password-hasher.js';

/** Global: lo usan companies y auth (dos módulos). */
@Global()
@Module({
  providers: [{ provide: PasswordHasher, useClass: BcryptPasswordHasher }],
  exports: [PasswordHasher],
})
export class PasswordHasherModule {}
