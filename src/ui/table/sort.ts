import { cycle } from "#utils/list.ts";

export interface Sort<T> {
  column: T;
  descending: boolean;
}

export function getNextSort<T>(
  columns: readonly [T, ...T[]],
  { column }: Sort<T>,
  ascendingColumns: readonly NoInfer<T>[] = [],
): Sort<T> {
  const next = cycle(columns, column, 1);
  return { column: next, descending: !ascendingColumns.includes(next) };
}

export function getSortParams<T>({ column, descending }: Sort<T>) {
  return { sortBy: column, direction: descending ? -1 : 1 };
}
