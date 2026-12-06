import type { TimeRange } from "#telemetry/time-buckets.ts";
import { StepKeys } from "#ui/keys/key-hints.tsx";

import type { TimeRangeState } from "./use-time-range.ts";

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
