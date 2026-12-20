export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
}

/** Lista paginada: el interceptor pone `items` en `data` y `meta` al lado (AGENTS §5). */
export class Paginated<T> {
  constructor(
    readonly items: T[],
    readonly meta: PageMeta,
  ) {}
}
