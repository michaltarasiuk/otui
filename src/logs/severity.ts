import { isDefined } from "#utils/isDefined.ts";

export const SEVERITY_LEVELS = ["TRACE", "DEBUG", "INFO", "WARN", "ERROR", "FATAL"] as const;
export type SeverityLevel = (typeof SEVERITY_LEVELS)[number];

const SEVERITY_NUMBERS_PER_LEVEL = 4;

export function getSeverityLevel(severityNumber: number | null) {
  if (!isDefined(severityNumber)) {
    return undefined;
  }
  return SEVERITY_LEVELS[Math.floor((severityNumber - 1) / SEVERITY_NUMBERS_PER_LEVEL)];
}

export function getMinSeverityNumber(level: SeverityLevel) {
  const levelIndex = SEVERITY_LEVELS.indexOf(level);
  return levelIndex * SEVERITY_NUMBERS_PER_LEVEL + 1;
}

export function isErrorLevel(level: SeverityLevel | undefined) {
  return level === "ERROR" || level === "FATAL";
}
