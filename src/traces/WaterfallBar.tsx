import { TextAttributes } from "@opentui/core";

import { getServiceColor, THEME } from "#ui/theme.ts";
import { formatDuration } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";

import type { Span } from "./span.ts";

function getBarColor(span: Span, isMuted: boolean) {
  if (isMuted) {
    return THEME.backgroundSelected;
  }
  if (span.is_error) {
    return THEME.textError;
  }
  return isDefined(span.service_name) ? getServiceColor(span.service_name) : THEME.textMuted;
}

interface WaterfallScaleProps {
  durationMs: number;
}

export function WaterfallScale({ durationMs }: WaterfallScaleProps) {
  return (
    <box flexDirection="row" justifyContent="space-between">
      <text fg={THEME.textMuted} attributes={TextAttributes.BOLD}>
        0
      </text>
      <text fg={THEME.textMuted} attributes={TextAttributes.BOLD}>
        {formatDuration(durationMs)}
      </text>
    </box>
  );
}

interface WaterfallBarProps {
  span: Span;
  traceDurationMs: number;
  muted: boolean;
}

export function WaterfallBar({ span, traceDurationMs, muted }: WaterfallBarProps) {
  const scale = traceDurationMs > 0 ? 1 / traceDurationMs : 0;
  const start = span.offset_ms * scale;
  const width = span.duration_ms * scale;

  return (
    <box flexDirection="row" flexGrow={1}>
      <box flexGrow={start} flexBasis={0} />
      <box flexGrow={width} flexBasis={0} minWidth={1} backgroundColor={getBarColor(span, muted)} />
      <box flexGrow={Math.max(0, 1 - start - width)} flexBasis={0} />
    </box>
  );
}
