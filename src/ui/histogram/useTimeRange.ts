import { useDeferredValue, useState } from "react";

import type { TimeRange } from "#telemetry/timeBuckets.ts";
import type { Direction } from "#utils/list.ts";

import { moveSelection } from "./bars.ts";

export function useTimeRange() {
  const [selected, setSelected] = useState<TimeRange | undefined>(undefined);
  const deferredSelected = useDeferredValue(selected);

  return {
    selected,
    deferredSelected,
    move(ranges: TimeRange[], direction: Direction) {
      setSelected((s) => moveSelection(ranges, s, direction));
    },
    clear() {
      setSelected(undefined);
    },
  };
}

export type TimeRangeState = ReturnType<typeof useTimeRange>;
