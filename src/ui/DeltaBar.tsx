import { TextAttributes } from "@opentui/core";

import { formatDuration, formatSignedDuration } from "#utils/format.ts";

import { THEME } from "./theme.ts";

const MAX_WIDTH = 1000;

interface DeltaBarProps {
  deltaMs: number;
  maxDeltaMs: number;
}

export function DeltaBar({ deltaMs, maxDeltaMs }: DeltaBarProps) {
  const width = maxDeltaMs > 0 ? (Math.abs(deltaMs) / maxDeltaMs) * MAX_WIDTH : 0;
  const leftWidth = deltaMs < 0 ? width : 0;
  const rightWidth = deltaMs > 0 ? width : 0;

  return (
    <box flexDirection="row" flexGrow={1}>
      <box flexGrow={MAX_WIDTH - leftWidth} flexBasis={0} />
      {leftWidth > 0 && (
        <box flexGrow={leftWidth} flexBasis={0} minWidth={1} backgroundColor={THEME.bar} />
      )}
      {rightWidth > 0 && (
        <box flexGrow={rightWidth} flexBasis={0} minWidth={1} backgroundColor={THEME.textError} />
      )}
      <box flexGrow={MAX_WIDTH - rightWidth} flexBasis={0} />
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
