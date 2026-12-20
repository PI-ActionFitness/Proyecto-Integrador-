import { applyDecorators, Type } from '@nestjs/common';
import { ApiExtraModels, ApiProperty, ApiResponse, getSchemaPath } from '@nestjs/swagger';

export class ApiErrorResponseDto {
  @ApiProperty({ type: Boolean, example: false }) success!: false;
  @ApiProperty({ type: Object, nullable: true, example: null }) data!: null;
  @ApiProperty({ type: String, example: 'Mensaje de error en español' }) error!: string;
}

/** Documenta `{ success, data, error }` con el DTO de datos dentro de `data`. */
export function ApiEnvelopeResponse(status: number, dataDto: Type<unknown>, description: string) {
  return applyDecorators(
    ApiExtraModels(dataDto),
    ApiResponse({
      status,
      description,
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: { $ref: getSchemaPath(dataDto) },
          error: { type: 'string', nullable: true, example: null },
        },
      },
    }),
  );
}

/** Igual que ApiEnvelopeResponse, pero `data` es una lista del DTO y se añade `meta` (listas paginadas). */
export function ApiPaginatedResponse(status: number, itemDto: Type<unknown>, description: string) {
  return applyDecorators(
    ApiExtraModels(itemDto),
    ApiResponse({
      status,
      description,
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: { type: 'array', items: { $ref: getSchemaPath(itemDto) } },
          error: { type: 'string', nullable: true, example: null },
          meta: {
            type: 'object',
            properties: {
              page: { type: 'integer', example: 1 },
              pageSize: { type: 'integer', example: 20 },
              total: { type: 'integer', example: 4 },
            },
          },
        },
      },
    }),
  );
}
