import { useDeferredValue, useState } from "react";

import type { TimeRange } from "#telemetry/timeBuckets.ts";
import { isDefined } from "#utils/isDefined.ts";
import type { Direction } from "#utils/list.ts";

export function getNextRange(
  ranges: TimeRange[],
  selected: TimeRange | undefined,
  direction: Direction,
) {
  let next: TimeRange | undefined;
  if (!isDefined(selected)) {
    next = ranges.at(-1);
  } else if (direction === 1) {
    next = ranges.find((range) => range.from >= selected.to);
  } else {
    next = ranges.findLast((range) => range.to <= selected.from);
  }
  return isDefined(next) ? { from: next.from, to: next.to } : selected;
}

export function useTimeRange() {
  const [selected, setSelected] = useState<TimeRange | undefined>(undefined);
  const deferredSelected = useDeferredValue(selected);

  return {
    selected,
    deferredSelected,
    move(ranges: TimeRange[], direction: Direction) {
      setSelected((s) => getNextRange(ranges, s, direction));
    },
    clear() {
      setSelected(undefined);
    },
  };
}

export type TimeRangeState = ReturnType<typeof useTimeRange>;
