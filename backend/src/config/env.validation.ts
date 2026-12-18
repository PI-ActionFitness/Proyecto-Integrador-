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
  validateSync,
} from 'class-validator';

const toBool = ({ value }: { value: unknown }): unknown =>
  value === 'true' ? true : value === 'false' ? false : value;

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
}

export function validateEnv(config: Record<string, unknown>): EnvironmentVariables {
  const env = plainToInstance(EnvironmentVariables, config, { exposeDefaultValues: true });
  const errors = validateSync(env, { skipMissingProperties: false });
  const problems = errors.flatMap((e) => Object.values(e.constraints ?? {}));
  if (env.NODE_ENV === 'production' && env.RATE_LIMIT_ENABLED === false) {
    problems.push('RATE_LIMIT_ENABLED no puede ser false en producción');
  }
  if (problems.length > 0) {
    throw new Error(`Variables de entorno inválidas: ${problems.join('; ')}`);
  }
  env.SWAGGER_ENABLED ??= env.NODE_ENV !== 'production';
  return env;
}
