import { cycle } from "#utils/list.ts";

export interface Sort<C> {
  column: C;
  descending: boolean;
}

export function nextSort<C>(
  columns: readonly [C, ...C[]],
  { column }: Sort<C>,
  ascendingColumns: readonly NoInfer<C>[] = [],
): Sort<C> {
  const next = cycle(columns, column, 1);
  return { column: next, descending: !ascendingColumns.includes(next) };
}

export function sortParams<C>({ column, descending }: Sort<C>) {
  return { sortBy: column, direction: descending ? -1 : 1 };
}
