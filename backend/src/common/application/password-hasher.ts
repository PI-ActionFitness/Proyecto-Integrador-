/** Puerto para hashear secretos (contraseña y PIN). `compare` llega con HU-2.2. */
export abstract class PasswordHasher {
  abstract hash(plain: string): Promise<string>;
}
