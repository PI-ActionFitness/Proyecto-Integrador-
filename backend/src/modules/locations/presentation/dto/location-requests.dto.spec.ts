import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { validationExceptionFactory } from '../../../../common/presentation/validation-exception.factory.js';
import {
  ChangeLocationStatusRequestDto,
  CreateLocationRequestDto,
  ListLocationsQueryDto,
  UpdateLocationRequestDto,
} from './location-requests.dto.js';

// Mismo ValidationPipe que configureApp, sin BD ni servidor.
const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  stopAtFirstError: true,
  exceptionFactory: validationExceptionFactory,
});
const body = (metatype: new () => object, value: unknown) =>
  pipe.transform(value, { type: 'body', metatype });
const query = (value: unknown) =>
  pipe.transform(value, { type: 'query', metatype: ListLocationsQueryDto });

describe('CreateLocationRequestDto', () => {
  it('recorta los espacios del nombre y del código', async () => {
    const dto = (await body(CreateLocationRequestDto, {
      name: '  Sede Norte  ',
      costCenterCode: ' 075 ',
    })) as CreateLocationRequestDto;
    expect(dto).toMatchObject({ name: 'Sede Norte', costCenterCode: '075' });
  });

  it.each([
    ['nombre 2', 'ab', '1'],
    ['nombre 80', 'a'.repeat(80), '1'],
    ['código 075', 'Sede', '075'],
    ['código CC_01', 'Sede', 'CC_01'],
    ['código A-1', 'Sede', 'A-1'],
    ['código 20', 'Sede', 'a'.repeat(20)],
  ])('acepta %s', async (_n, name, costCenterCode) => {
    await expect(body(CreateLocationRequestDto, { name, costCenterCode })).resolves.toBeDefined();
  });

  it.each([
    ['nombre de 1', 'a', '1'],
    ['nombre de 81', 'a'.repeat(81), '1'],
    ['nombre solo espacios', '   ', '1'],
    ['código con espacio', 'Sede', '07 5'],
    ['código con ñ', 'Sede', 'ñ1'],
    ['código de 21', 'Sede', 'a'.repeat(21)],
    ['código vacío', 'Sede', ''],
  ])('rechaza %s', async (_n, name, costCenterCode) => {
    await expect(body(CreateLocationRequestDto, { name, costCenterCode })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('companyId o isActive en el cuerpo -> 400', async () => {
    await expect(
      body(CreateLocationRequestDto, { name: 'Sede', costCenterCode: '1', companyId: 'x' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      body(CreateLocationRequestDto, { name: 'Sede', costCenterCode: '1', isActive: false }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('UpdateLocationRequestDto y ChangeLocationStatusRequestDto', () => {
  it('update acepta uno o ninguno (lo de "al menos uno" lo valida el caso de uso)', async () => {
    await expect(body(UpdateLocationRequestDto, { name: 'Nueva' })).resolves.toBeDefined();
    await expect(body(UpdateLocationRequestDto, {})).resolves.toBeDefined();
    await expect(body(UpdateLocationRequestDto, { name: 'a' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('name o costCenterCode en null -> 400 (no 500)', async () => {
    await expect(body(UpdateLocationRequestDto, { name: null })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(body(UpdateLocationRequestDto, { costCenterCode: null })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('isActive debe ser booleano', async () => {
    await expect(body(ChangeLocationStatusRequestDto, { isActive: false })).resolves.toBeDefined();
    await expect(body(ChangeLocationStatusRequestDto, { isActive: 'no' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(body(ChangeLocationStatusRequestDto, {})).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});

describe('ListLocationsQueryDto', () => {
  it('por defecto page 1 y pageSize 20', async () => {
    expect(await query({})).toMatchObject({ page: 1, pageSize: 20 });
  });

  it("isActive 'false' -> false (no true) y 'true' -> true", async () => {
    expect(await query({ isActive: 'false' })).toMatchObject({ isActive: false });
    expect(await query({ isActive: 'true' })).toMatchObject({ isActive: true });
  });

  it.each([
    { isActive: 'x' },
    { pageSize: '0' },
    { pageSize: '101' },
    { pageSize: 'abc' },
    { page: '0' },
  ])('rechaza %o', async (q) => {
    await expect(query(q)).rejects.toBeInstanceOf(BadRequestException);
  });
});
