/** Puerto de cifrado del secreto TOTP (AES-256-GCM, AAD = id del usuario). */
export abstract class TotpSecretCipher {
  abstract encrypt(plain: string, userId: string): string;
  /** Lanza si la etiqueta GCM no valida, el AAD no coincide o la versión de clave no es la vigente. */
  abstract decrypt(payload: string, userId: string): string;
}
