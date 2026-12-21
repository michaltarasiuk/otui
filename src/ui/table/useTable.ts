import { useState } from "react";

import { clampIndex, findIndex, type Step } from "#utils/collection.ts";
import { isDefined } from "#utils/isDefined.ts";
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
    return findIndex(rows, (row) => getId(row) === id);
  }

  function moveTo(target: (from: number) => number) {
    setSelection((old) => {
      const from = indexOf(old.id) ?? clampIndex(rows, old.index);
      const to = isDefined(from) ? target(from) : undefined;
      const row = isDefined(to) ? rows[to] : undefined;
      return isDefined(to) && isDefined(row) ? { id: getId(row), index: to } : old;
    });
  }

  const index = indexOf(selection.id);
  if (isDefined(index) && index !== selection.index) {
    setSelection({ ...selection, index });
  }
  const selectedIndex = index ?? clampIndex(rows, selection.index);

  return {
    rows,
    getId,
    selected: isDefined(selectedIndex) ? rows[selectedIndex] : undefined,
    selectedIndex,
    select: (id: string) => setSelection((old) => ({ ...old, id })),
    move: (offset: number) => moveTo((from) => clamp(from + offset, 0, rows.length - 1)),
    moveToMatch: (step: Step, isMatch: (row: T) => boolean) =>
      moveTo((from) => {
        for (let distance = 1; distance < rows.length; distance++) {
          const index = (from + step * distance + rows.length) % rows.length;
          const row = rows[index];
          if (isDefined(row) && isMatch(row)) {
            return index;
          }
        }
        return from;
      }),
  };
}
