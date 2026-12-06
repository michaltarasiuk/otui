import { useDeferredValue, useState } from "react";

import type { TimeRange } from "#telemetry/time-buckets.ts";
import type { Step } from "#utils/cycle.ts";

import { stepSelection } from "./bars.ts";

export function useTimeRange() {
  const [selected, setSelected] = useState<TimeRange | undefined>(undefined);
  const deferredSelected = useDeferredValue(selected);

  return {
    selected,
    deferredSelected,
    step(occupied: TimeRange[], step: Step) {
      setSelected((selected) => stepSelection(occupied, selected, step));
    },
    clear() {
      setSelected(undefined);
    },
  };
}

export type TimeRangeState = ReturnType<typeof useTimeRange>;
