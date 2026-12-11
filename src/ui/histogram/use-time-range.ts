import { useDeferredValue } from "react";

import type { TimeRange } from "#telemetry/time-buckets.ts";
import type { Step } from "#utils/cycle.ts";

import { stepSelection } from "./bars.ts";

type Selected = TimeRange | undefined;

export function useTimeRange(
  selected: Selected,
  onChange: (update: (selected: Selected) => Selected) => void,
) {
  const deferredSelected = useDeferredValue(selected);

  return {
    selected,
    deferredSelected,
    step(occupied: TimeRange[], step: Step) {
      onChange((selected) => stepSelection(occupied, selected, step));
    },
    clear() {
      onChange(() => undefined);
    },
  };
}

export type TimeRangeState = ReturnType<typeof useTimeRange>;
