import type { ColorInput } from "@opentui/core";

import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";

import type { SeverityLevel } from "./severity.ts";

const SEVERITY_COLORS = {
  TRACE: THEME.textMuted,
  DEBUG: THEME.textMuted,
  INFO: THEME.text,
  WARN: THEME.textWarning,
  ERROR: THEME.textError,
  FATAL: THEME.textError,
} satisfies Record<SeverityLevel, ColorInput>;

export function getSeverityColor(level: SeverityLevel | undefined) {
  return isDefined(level) ? SEVERITY_COLORS[level] : THEME.textMuted;
}
