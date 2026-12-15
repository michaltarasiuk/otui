import type { TimeRange } from "#telemetry/timeBuckets.ts";
import { StepKeys } from "#ui/keys/KeyHints.tsx";

import type { TimeRangeState } from "./useTimeRange.ts";

interface RangeKeysProps {
  timeRange: TimeRangeState;
  filled: TimeRange[];
}

export function RangeKeys({ timeRange, filled }: RangeKeysProps) {
  return (
    <StepKeys
      forward="right"
      backward="left"
      forwardDescription="later range"
      backwardDescription="earlier range"
      onStep={(step) => timeRange.step(filled, step)}
    >
      range
    </StepKeys>
  );
}
