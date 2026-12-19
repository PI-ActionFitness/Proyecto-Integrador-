import { plainToInstance, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

const toBool = ({ value }: { value: unknown }): unknown =>
  value === 'true' ? true : value === 'false' ? false : value;

const EXAMPLE_SECRET_PREFIX = 'cambia-esto';

/** Variables de entorno de la app. Si alguna es inválida la app no arranca. */
export class EnvironmentVariables {
  @IsOptional()
  @IsIn(['development', 'test', 'production'])
  NODE_ENV: 'development' | 'test' | 'production' = 'development';

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? Number(value) : value))
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3001;

  @IsString()
  @Matches(/^postgres(ql)?:\/\//, { message: 'DATABASE_URL debe empezar por postgresql://' })
  DATABASE_URL!: string;

  // Lista de orígenes http(s) separados por coma; el comodín * no se admite (con credentials).
  @IsString()
  @Matches(/^https?:\/\/[^\s,*]+(\s*,\s*https?:\/\/[^\s,*]+)*$/, {
    message: 'CORS_ORIGINS debe ser una lista de orígenes http(s) separados por comas, sin *',
  })
  CORS_ORIGINS!: string;

  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  SWAGGER_ENABLED?: boolean;

  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  RATE_LIMIT_ENABLED: boolean = true;

  // Secretos de firma JWT (HU-2.2, ADR-003): distintos entre sí para que un token MFA nunca valga como access.
  @IsString()
  @MinLength(32, { message: 'JWT_ACCESS_SECRET debe tener al menos 32 caracteres' })
  JWT_ACCESS_SECRET!: string;

  @IsString()
  @MinLength(32, { message: 'JWT_MFA_SECRET debe tener al menos 32 caracteres' })
  JWT_MFA_SECRET!: string;

  // Clave AES-256-GCM del secreto TOTP: base64 de exactamente 32 bytes (se comprueba en validateEnv).
  @IsString()
  TOTP_ENCRYPTION_KEY!: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? Number(value) : value))
  @IsInt()
  @Min(1)
  @Max(999)
  TOTP_ENCRYPTION_KEY_VERSION: number = 1;

  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  AUTH_COOKIE_SECURE: boolean = true;

  @IsOptional()
  @IsIn(['lax', 'strict', 'none'])
  AUTH_COOKIE_SAMESITE: 'lax' | 'strict' | 'none' = 'lax';

  // Saltos de proxy de confianza para obtener la IP real del cliente (0 = sin proxy).
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? Number(value) : value))
  @IsInt()
  @Min(0)
  @Max(5)
  TRUST_PROXY: number = 0;
}

export function validateEnv(config: Record<string, unknown>): EnvironmentVariables {
  const env = plainToInstance(EnvironmentVariables, config, { exposeDefaultValues: true });
  const errors = validateSync(env, { skipMissingProperties: false });
  const problems = errors.flatMap((e) => Object.values(e.constraints ?? {}));
  if (env.NODE_ENV === 'production' && env.RATE_LIMIT_ENABLED === false) {
    problems.push('RATE_LIMIT_ENABLED no puede ser false en producción');
  }
  if (typeof env.TOTP_ENCRYPTION_KEY === 'string') {
    const isBase64 = /^[A-Za-z0-9+/]+={0,2}$/.test(env.TOTP_ENCRYPTION_KEY);
    if (!isBase64 || Buffer.from(env.TOTP_ENCRYPTION_KEY, 'base64').length !== 32) {
      problems.push('TOTP_ENCRYPTION_KEY debe ser base64 de exactamente 32 bytes');
    }
  }
  if (typeof env.JWT_ACCESS_SECRET === 'string' && env.JWT_ACCESS_SECRET === env.JWT_MFA_SECRET) {
    problems.push('JWT_ACCESS_SECRET y JWT_MFA_SECRET deben ser distintos');
  }
  if (env.NODE_ENV === 'production' && env.AUTH_COOKIE_SECURE === false) {
    problems.push('AUTH_COOKIE_SECURE no puede ser false en producción');
  }
  if (env.AUTH_COOKIE_SAMESITE === 'none' && env.AUTH_COOKIE_SECURE === false) {
    problems.push('AUTH_COOKIE_SAMESITE=none exige AUTH_COOKIE_SECURE=true');
  }
  if (env.NODE_ENV === 'production') {
    // Los valores de .env.example son públicos: en producción no pueden usarse como secretos.
    for (const key of ['JWT_ACCESS_SECRET', 'JWT_MFA_SECRET'] as const) {
      if (typeof env[key] === 'string' && env[key].startsWith(EXAMPLE_SECRET_PREFIX)) {
        problems.push(`${key} no puede ser el valor de ejemplo de .env.example en producción`);
      }
    }
    if (
      typeof env.TOTP_ENCRYPTION_KEY === 'string' &&
      Buffer.from(env.TOTP_ENCRYPTION_KEY, 'base64').equals(Buffer.alloc(32))
    ) {
      problems.push(
        'TOTP_ENCRYPTION_KEY no puede ser la clave de ejemplo (ceros) de .env.example en producción',
      );
    }
  }
  if (problems.length > 0) {
    throw new Error(`Variables de entorno inválidas: ${problems.join('; ')}`);
  }
  env.SWAGGER_ENABLED ??= env.NODE_ENV !== 'production';
  return env;
}
