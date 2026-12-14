import { useState } from "react";

import { around, type Step } from "#utils/collection.ts";
import { isDefined } from "#utils/isDefined.ts";
import { clamp } from "#utils/number.ts";

interface Picked {
  key: string | undefined;
  index: number;
}

function indexOfKey<T>(items: readonly T[], keyOf: (item: T) => string, key: string | undefined) {
  return items.findIndex((item) => keyOf(item) === key);
}

function pickedIndex<T>(items: readonly T[], keyOf: (item: T) => string, { key, index }: Picked) {
  const foundIndex = indexOfKey(items, keyOf, key);
  return foundIndex === -1 ? clamp(index, 0, items.length - 1) : foundIndex;
}

export function useSelection<T>(
  items: readonly T[],
  keyOf: (item: T) => string,
  initialKey?: string,
) {
  const [picked, setPicked] = useState<Picked>({ key: initialKey, index: 0 });

  function setSelected(update: (prevSelected: T) => T | undefined) {
    setPicked((prevPicked) => {
      const prevSelected = items[pickedIndex(items, keyOf, prevPicked)];
      const nextSelected = isDefined(prevSelected) ? update(prevSelected) : undefined;
      return isDefined(nextSelected)
        ? { key: keyOf(nextSelected), index: items.indexOf(nextSelected) }
        : prevPicked;
    });
  }

  const foundIndex = indexOfKey(items, keyOf, picked.key);
  if (foundIndex !== -1 && foundIndex !== picked.index) {
    setPicked({ key: picked.key, index: foundIndex });
  }

  const selected = items[pickedIndex(items, keyOf, picked)];

  return {
    items,
    index: isDefined(selected) ? items.indexOf(selected) : -1,
    selected,
    keyOf,
    move(offset: number) {
      setSelected(
        (prevSelected) => items[clamp(items.indexOf(prevSelected) + offset, 0, items.length - 1)],
      );
    },
    jump(step: Step, match: (item: T) => boolean) {
      setSelected((prevSelected) => around(items, prevSelected, step).find((item) => match(item)));
    },
    select(key: string) {
      const index = indexOfKey(items, keyOf, key);
      setPicked((prevPicked) => ({ key, index: index === -1 ? prevPicked.index : index }));
    },
  };
}

export type Selection<T> = ReturnType<typeof useSelection<T>>;
