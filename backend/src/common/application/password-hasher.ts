/** Puerto para hashear y verificar contraseñas. */
export abstract class PasswordHasher {
  abstract hash(plain: string): Promise<string>;
  /** Con `hash === null` compara contra un hash ficticio y devuelve false (tiempos parejos ante usuario inexistente). */
  abstract compare(plain: string, hash: string | null): Promise<boolean>;
}
