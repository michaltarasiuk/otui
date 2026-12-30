import { TextAttributes } from "@opentui/core";

import { formatDuration, formatSignedDuration } from "#utils/format.ts";

import { THEME } from "./theme.ts";

export const DELTA_BAR_WIDTH = 24;

interface DeltaBarProps {
  deltaMs: number;
  maxDeltaMs: number;
}

export function DeltaBar({ deltaMs, maxDeltaMs }: DeltaBarProps) {
  const width = maxDeltaMs > 0 ? (Math.abs(deltaMs) / maxDeltaMs) * 100 : 0;

  return (
    <box flexDirection="row" flexGrow={1}>
      <box flexDirection="row" justifyContent="flex-end" flexGrow={1} flexBasis={0}>
        {deltaMs < 0 && <box width={`${width}%`} minWidth={1} backgroundColor={THEME.bar} />}
      </box>
      <box flexDirection="row" flexGrow={1} flexBasis={0}>
        {deltaMs > 0 && <box width={`${width}%`} minWidth={1} backgroundColor={THEME.textError} />}
      </box>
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
