export interface AttemptKeys {
  ip: string;
  email: string | null;
}

export abstract class LoginAttemptsRepository {
  /** Segundos restantes del bloqueo más largo entre IP y cuenta; 0 si no hay bloqueo. */
  abstract blockedForSeconds(keys: AttemptKeys, now: Date): Promise<number>;
  /** true si este fallo provocó un bloqueo nuevo (para auditar AUTH_LOCKED). */
  abstract recordFailure(keys: AttemptKeys, now: Date): Promise<boolean>;
  /** Tras un login completo: borra el contador de la cuenta (no el de la IP) y filas viejas (> 1 día). */
  abstract clearAccount(email: string, now: Date): Promise<void>;
}
