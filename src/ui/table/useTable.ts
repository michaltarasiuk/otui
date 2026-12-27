import { useState } from "react";

import { isDefined } from "#utils/isDefined.ts";
import { type Direction, findNext } from "#utils/list.ts";
import { clamp } from "#utils/number.ts";

interface TableOptions<T> {
  rows: readonly T[];
  getId: (row: T) => string;
  initialSelectedId?: string;
}

export type TableState<T> = ReturnType<typeof useTable<T>>;

export function useTable<T>({ rows, getId, initialSelectedId }: TableOptions<T>) {
  const [selection, setSelection] = useState({ id: initialSelectedId, index: 0 });

  function indexOf(id: string | undefined) {
    const index = rows.findIndex((row) => getId(row) === id);
    return index === -1 ? undefined : index;
  }

  function nearestIndex(index: number) {
    return rows.length === 0 ? undefined : clamp(index, 0, rows.length - 1);
  }

  function moveTo(target: (from: number) => number) {
    setSelection((s) => {
      const from = indexOf(s.id) ?? nearestIndex(s.index);
      const to = isDefined(from) ? target(from) : undefined;
      const row = isDefined(to) ? rows[to] : undefined;
      return isDefined(to) && isDefined(row) ? { id: getId(row), index: to } : s;
    });
  }

  const index = indexOf(selection.id);
  if (isDefined(index) && index !== selection.index) {
    setSelection({ ...selection, index });
  }
  const selectedIndex = index ?? nearestIndex(selection.index);

  return {
    rows,
    getId,
    selected: isDefined(selectedIndex) ? rows[selectedIndex] : undefined,
    selectedIndex,
    select(id: string) {
      setSelection((s) => ({ ...s, id }));
    },
    move(offset: number) {
      moveTo((from) => clamp(from + offset, 0, rows.length - 1));
    },
    moveToMatch(direction: Direction, isMatch: (row: T) => boolean) {
      moveTo((from) => findNext(rows, from, direction, isMatch) ?? from);
    },
  };
}
