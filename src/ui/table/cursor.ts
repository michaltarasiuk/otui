import { around, clampIndex, findIndex, type Step } from "#utils/collection.ts";
import { isDefined } from "#utils/isDefined.ts";

export interface Cursor {
  key: string | undefined;
  index: number;
}

export interface KeyedList<T> {
  items: readonly T[];
  keyOf: (item: T) => string;
}

export function indexOfKey<T>({ items, keyOf }: KeyedList<T>, key: string | undefined) {
  return findIndex(items, (item) => keyOf(item) === key);
}

export function cursorIndex<T>(list: KeyedList<T>, cursor: Cursor) {
  return indexOfKey(list, cursor.key) ?? clampIndex(list.items, cursor.index);
}

export function moveCursor<T>(list: KeyedList<T>, cursor: Cursor, offset: number) {
  const index = cursorIndex(list, cursor);
  if (!isDefined(index)) {
    return cursor;
  }
  const next = clampIndex(list.items, index + offset);
  const item = isDefined(next) ? list.items[next] : undefined;
  return isDefined(next) && isDefined(item) ? { key: list.keyOf(item), index: next } : cursor;
}

export function jumpCursor<T>(
  list: KeyedList<T>,
  cursor: Cursor,
  step: Step,
  match: (item: T) => boolean,
) {
  const index = cursorIndex(list, cursor);
  const item = isDefined(index) ? list.items[index] : undefined;
  if (!isDefined(item)) {
    return cursor;
  }
  const next = around(list.items, item, step).find((other) => match(other));
  return isDefined(next) ? { key: list.keyOf(next), index: list.items.indexOf(next) } : cursor;
}

export function cursorAtKey<T>(list: KeyedList<T>, cursor: Cursor, key: string) {
  return { key, index: indexOfKey(list, key) ?? cursor.index };
}
