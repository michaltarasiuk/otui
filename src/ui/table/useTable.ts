import { useState } from "react";

import type { Step } from "#utils/collection.ts";
import { isDefined } from "#utils/isDefined.ts";

import { type Cursor, getCursorIndex, getMatchingCursor, getRelativeCursor } from "./cursor.ts";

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
  selectRelativeRow: (offset: number) => void;
  selectMatchingRow: (step: Step, match: (item: T) => boolean) => void;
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
    selectRelativeRow: (offset) => {
      setCursor((old) => getRelativeCursor(options, old, offset));
    },
    selectMatchingRow: (step, match) => {
      setCursor((old) => getMatchingCursor(options, old, step, match));
    },
  };
}
