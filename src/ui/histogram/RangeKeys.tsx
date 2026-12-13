import type { TimeRange } from "#telemetry/timeBuckets.ts";
import { StepKeys } from "#ui/keys/KeyHints.tsx";

import type { TimeRangeState } from "./useTimeRange.ts";

interface RangeKeysProps {
  timeRange: TimeRangeState;
  occupied: TimeRange[];
}

export function RangeKeys({ timeRange, occupied }: RangeKeysProps) {
  return (
    <StepKeys
      forward="right"
      backward="left"
      forwardDescription="later range"
      backwardDescription="earlier range"
      onStep={(step) => timeRange.step(occupied, step)}
    >
      range
    </StepKeys>
  );
}
