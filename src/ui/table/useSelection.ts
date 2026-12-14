import { useState } from "react";

import type { Step } from "#utils/collection.ts";
import { isDefined } from "#utils/isDefined.ts";

import { type Cursor, cursorAtKey, cursorIndex, jumpCursor, moveCursor } from "./cursor.ts";

export interface Selection<T> {
  items: readonly T[];
  index: number;
  selected: T | undefined;
  keyOf: (item: T) => string;
  move(offset: number): void;
  jump(step: Step, match: (item: T) => boolean): void;
  select(key: string): void;
}

export function useSelection<T>(
  items: readonly T[],
  keyOf: (item: T) => string,
  initialKey?: string,
): Selection<T> {
  const list = { items, keyOf };
  const [cursor, setCursor] = useState<Cursor>({ key: initialKey, index: 0 });

  const index = cursorIndex(list, cursor);
  if (isDefined(index) && index !== cursor.index) {
    setCursor({ key: cursor.key, index });
  }

  return {
    items,
    index: index ?? -1,
    selected: isDefined(index) ? items[index] : undefined,
    keyOf,
    move(offset: number) {
      setCursor((prevCursor) => moveCursor(list, prevCursor, offset));
    },
    jump(step: Step, match: (item: T) => boolean) {
      setCursor((prevCursor) => jumpCursor(list, prevCursor, step, match));
    },
    select(key: string) {
      setCursor((prevCursor) => cursorAtKey(list, prevCursor, key));
    },
  };
}
