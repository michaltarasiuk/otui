import { around, clampIndex, findIndex, type Step } from "#utils/collection.ts";
import { isDefined } from "#utils/isDefined.ts";

export interface Cursor {
  id: string | undefined;
  index: number;
}

export interface CursorOptions<T> {
  data: readonly T[];
  getRowId: (item: T) => string;
}

export function getCursorIndex<T>({ data, getRowId }: CursorOptions<T>, cursor: Cursor) {
  return findIndex(data, (item) => getRowId(item) === cursor.id) ?? clampIndex(data, cursor.index);
}

function getCursorAt<T>(options: CursorOptions<T>, index: number | undefined, old: Cursor) {
  const item = isDefined(index) ? options.data[index] : undefined;
  return isDefined(index) && isDefined(item) ? { id: options.getRowId(item), index } : old;
}

export function getRelativeCursor<T>(options: CursorOptions<T>, old: Cursor, offset: number) {
  const index = getCursorIndex(options, old);
  return isDefined(index)
    ? getCursorAt(options, clampIndex(options.data, index + offset), old)
    : old;
}

export function getMatchingCursor<T>(
  options: CursorOptions<T>,
  old: Cursor,
  step: Step,
  match: (item: T) => boolean,
) {
  const index = getCursorIndex(options, old);
  const item = isDefined(index) ? options.data[index] : undefined;
  if (!isDefined(item)) {
    return old;
  }
  const next = around(options.data, item, step).find((other) => match(other));
  return isDefined(next) ? getCursorAt(options, options.data.indexOf(next), old) : old;
}
