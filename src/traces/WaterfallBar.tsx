import { TextAttributes } from "@opentui/core";

import { serviceColor, THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { formatDuration } from "#utils/time.ts";

import type { Span } from "./span.ts";

function barColor(span: Span, muted: boolean) {
  if (muted) {
    return THEME.backgroundSelected;
  }
  if (span.is_error) {
    return THEME.textError;
  }
  return isDefined(span.service_name) ? serviceColor(span.service_name) : THEME.textMuted;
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
  const before = span.offset_ms * scale;
  const during = span.duration_ms * scale;

  return (
    <box flexDirection="row" flexGrow={1}>
      <box flexGrow={before} flexBasis={0} />
      <box flexGrow={during} flexBasis={0} minWidth={1} backgroundColor={barColor(span, muted)} />
      <box flexGrow={Math.max(0, 1 - before - during)} flexBasis={0} />
    </box>
  );
}
