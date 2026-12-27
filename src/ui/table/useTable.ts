import { useState } from "react";

import { isDefined } from "#utils/isDefined.ts";
import { type Direction, findNext } from "#utils/list.ts";
import { clamp } from "#utils/number.ts";

interface TableOptions<T> {
  rows: readonly T[];
  getId: (row: T) => string;
  initialSelectedId?: string;
}

interface Selection {
  id: string | undefined;
  index: number;
}

export type TableState<T> = ReturnType<typeof useTable<T>>;

export function useTable<T>({ rows, getId, initialSelectedId }: TableOptions<T>) {
  const [selection, setSelection] = useState<Selection>({ id: initialSelectedId, index: 0 });
  const lastIndex = rows.length - 1;

  function getIndex({ id, index }: Selection) {
    const foundIndex = rows.findIndex((row) => getId(row) === id);
    return foundIndex === -1 ? clamp(index, 0, lastIndex) : foundIndex;
  }

  function moveTo(row: T | undefined, s: Selection) {
    return isDefined(row) ? { ...s, id: getId(row) } : s;
  }

  const selectedIndex = getIndex(selection);
  if (selectedIndex !== selection.index) {
    setSelection({ ...selection, index: selectedIndex });
  }

  return {
    rows,
    getId,
    selected: rows[selectedIndex],
    selectedIndex,
    select(id: string) {
      setSelection((s) => ({ ...s, id }));
    },
    move(offset: number) {
      setSelection((s) => moveTo(rows[clamp(getIndex(s) + offset, 0, lastIndex)], s));
    },
    moveToMatch(direction: Direction, isMatch: (row: T) => boolean) {
      setSelection((s) => moveTo(findNext(rows, getIndex(s), direction, isMatch), s));
    },
  };
}
