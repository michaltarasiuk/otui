import { cycle } from "./collection.ts";

export interface Sort<C> {
  column: C;
  descending: boolean;
}

export function nextSort<C>(
  columns: readonly [C, ...C[]],
  { column }: Sort<C>,
  ascending: readonly NoInfer<C>[] = [],
): Sort<C> {
  const next = cycle(columns, column, 1);
  return { column: next, descending: !ascending.includes(next) };
}

export function sortParams<C>({ column, descending }: Sort<C>) {
  return { sortBy: column, direction: descending ? -1 : 1 };
}
