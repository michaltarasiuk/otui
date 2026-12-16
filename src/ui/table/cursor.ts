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

function getCursorAt<T>(options: CursorOptions<T>, index: number | undefined, cursor: Cursor) {
  const item = isDefined(index) ? options.data[index] : undefined;
  return isDefined(index) && isDefined(item) ? { id: options.getRowId(item), index } : cursor;
}

export function moveCursor<T>(options: CursorOptions<T>, cursor: Cursor, offset: number) {
  const index = getCursorIndex(options, cursor);
  return isDefined(index)
    ? getCursorAt(options, clampIndex(options.data, index + offset), cursor)
    : cursor;
}

export function moveCursorToMatch<T>(
  options: CursorOptions<T>,
  cursor: Cursor,
  step: Step,
  isMatch: (item: T) => boolean,
) {
  const index = getCursorIndex(options, cursor);
  const item = isDefined(index) ? options.data[index] : undefined;
  if (!isDefined(item)) {
    return cursor;
  }
  const next = around(options.data, item, step).find((other) => isMatch(other));
  return isDefined(next) ? getCursorAt(options, options.data.indexOf(next), cursor) : cursor;
}
