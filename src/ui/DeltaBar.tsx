import { TextAttributes } from "@opentui/core";

import { formatDuration, formatSignedDuration } from "#utils/format.ts";

import { THEME } from "./theme.ts";

const MAX_GROW = 1000;

interface DeltaBarProps {
  deltaMs: number;
  maxDeltaMs: number;
}

export function DeltaBar({ deltaMs, maxDeltaMs }: DeltaBarProps) {
  const grow = maxDeltaMs > 0 ? (Math.abs(deltaMs) / maxDeltaMs) * MAX_GROW : 0;
  const fasterGrow = deltaMs < 0 ? grow : 0;
  const slowerGrow = deltaMs > 0 ? grow : 0;

  return (
    <box flexDirection="row" flexGrow={1}>
      <box flexGrow={MAX_GROW - fasterGrow} flexBasis={0} />
      {fasterGrow > 0 && (
        <box flexGrow={fasterGrow} flexBasis={0} minWidth={1} backgroundColor={THEME.bar} />
      )}
      {slowerGrow > 0 && (
        <box flexGrow={slowerGrow} flexBasis={0} minWidth={1} backgroundColor={THEME.textError} />
      )}
      <box flexGrow={MAX_GROW - slowerGrow} flexBasis={0} />
    </box>
  );
}

interface DeltaScaleProps {
  maxDeltaMs: number;
}

export function DeltaScale({ maxDeltaMs }: DeltaScaleProps) {
  return (
    <box flexDirection="row" justifyContent="space-between">
      <text fg={THEME.textMuted} attributes={TextAttributes.BOLD} wrapMode="none" truncate>
        -{formatDuration(maxDeltaMs)}
      </text>
      <text fg={THEME.textMuted} attributes={TextAttributes.BOLD} wrapMode="none" truncate>
        0
      </text>
      <text fg={THEME.textMuted} attributes={TextAttributes.BOLD} wrapMode="none" truncate>
        {formatSignedDuration(maxDeltaMs)}
      </text>
    </box>
  );
}
