import { useDeferredValue, useState } from "react";

import type { TimeRange } from "#telemetry/timeBuckets.ts";
import type { Direction } from "#utils/list.ts";

import { stepSelection } from "./bars.ts";

export function useTimeRange() {
  const [selected, setSelected] = useState<TimeRange | undefined>(undefined);
  const deferredSelected = useDeferredValue(selected);

  return {
    selected,
    deferredSelected,
    step(filled: TimeRange[], direction: Direction) {
      setSelected((old) => stepSelection(filled, old, direction));
    },
    clear() {
      setSelected(undefined);
    },
  };
}

export type TimeRangeState = ReturnType<typeof useTimeRange>;
