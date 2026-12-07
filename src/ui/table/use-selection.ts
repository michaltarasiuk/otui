import { useState } from "react";

import { around, type Step } from "#utils/cycle.ts";
import { isDefined } from "#utils/is-defined.ts";
import { clamp } from "#utils/number.ts";

interface Picked {
  key: string | null;
  index: number;
}

export function useSelection<T>(
  items: readonly T[],
  keyOf: (item: T) => string,
  initialKey: string | null = null,
) {
  const [picked, setPicked] = useState<Picked>({ key: initialKey, index: 0 });

  function indexOfKey(key: string | null) {
    return items.findIndex((item) => keyOf(item) === key);
  }

  function pickedIndex({ key, index }: Picked) {
    const found = indexOfKey(key);
    return found === -1 ? clamp(index, 0, items.length - 1) : found;
  }

  function setSelected(update: (prevSelected: T) => T | undefined) {
    setPicked((prev) => {
      const prevSelected = items[pickedIndex(prev)];
      const nextSelected = isDefined(prevSelected) ? update(prevSelected) : undefined;
      return isDefined(nextSelected)
        ? { key: keyOf(nextSelected), index: items.indexOf(nextSelected) }
        : prev;
    });
  }

  const found = indexOfKey(picked.key);
  if (found !== -1 && found !== picked.index) {
    setPicked({ key: picked.key, index: found });
  }

  const selected = items[pickedIndex(picked)];

  return {
    items,
    index: isDefined(selected) ? items.indexOf(selected) : -1,
    selected,
    keyOf,
    move(offset: number) {
      setSelected((prev) => items[clamp(items.indexOf(prev) + offset, 0, items.length - 1)]);
    },
    jump(step: Step, match: (item: T) => boolean) {
      setSelected((prev) => around(items, prev, step).find((item) => match(item)));
    },
    select(key: string) {
      const index = indexOfKey(key);
      setPicked((prev) => ({ key, index: index === -1 ? prev.index : index }));
    },
  };
}

export type Selection<T> = ReturnType<typeof useSelection<T>>;
