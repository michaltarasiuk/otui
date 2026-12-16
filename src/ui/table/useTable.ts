import { useState } from "react";

import type { Step } from "#utils/collection.ts";
import { isDefined } from "#utils/isDefined.ts";

import { type Cursor, getCursorIndex, moveCursorToMatch, moveCursor } from "./cursor.ts";

export interface Row<T> {
  id: string;
  index: number;
  item: T;
  isSelected: boolean;
  select: () => void;
}

interface TableOptions<T> {
  data: readonly T[];
  getRowId: (item: T) => string;
  initialSelectedId?: string;
}

export interface Table<T> {
  rows: Row<T>[];
  selected: T | undefined;
  selectRow: (id: string) => void;
  move: (offset: number) => void;
  moveToMatch: (step: Step, isMatch: (item: T) => boolean) => void;
}

export function useTable<T>({ data, getRowId, initialSelectedId }: TableOptions<T>): Table<T> {
  const [cursor, setCursor] = useState<Cursor>({ id: initialSelectedId, index: 0 });
  const options = { data, getRowId };
  const selectedIndex = getCursorIndex(options, cursor);

  const rows = data.map((item, index): Row<T> => {
    const id = getRowId(item);
    return {
      id,
      index,
      item,
      isSelected: index === selectedIndex,
      select: () => setCursor({ id, index }),
    };
  });
  const selected = isDefined(selectedIndex) ? rows[selectedIndex] : undefined;

  if (isDefined(selected) && selected.id === cursor.id && selected.index !== cursor.index) {
    setCursor({ ...cursor, index: selected.index });
  }

  return {
    rows,
    selected: selected?.item,
    selectRow: (id) => {
      setCursor((old) => ({ ...old, id }));
    },
    move: (offset) => {
      setCursor((old) => moveCursor(options, old, offset));
    },
    moveToMatch: (step, isMatch) => {
      setCursor((old) => moveCursorToMatch(options, old, step, isMatch));
    },
  };
}
