import { isDefined } from "./isDefined.ts";
import { round } from "./number.ts";
import { formatInUnits, type Unit } from "./units.ts";

export const SECOND_MS = 1000;
export const MINUTE_MS = 60 * SECOND_MS;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

const DURATION_UNITS: readonly [Unit, ...Unit[]] = [
  { suffix: "µs", size: 1e-3, digits: 0 },
  { suffix: "ms", size: 1, digits: 1 },
  { suffix: "s", size: SECOND_MS, digits: 2 },
];

const MS_PER_UNIT: Record<string, number> = {
  ns: 1e-6,
  us: 1e-3,
  µs: 1e-3,
  ms: 1,
  s: SECOND_MS,
  m: MINUTE_MS,
  h: HOUR_MS,
};

const dayFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

const timeFormatter = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  fractionalSecondDigits: 3,
});

const TIME_LENGTHS = {
  minute: "00:00".length,
  second: "00:00:00".length,
  millisecond: "00:00:00.000".length,
};

const durationRe = /^(\d+(?:\.\d+)?)(ns|us|µs|ms|s|m|h)?$/;

export function formatDuration(ms: number) {
  if (ms < 0) {
    throw new RangeError(`Duration must not be negative: ${ms}ms`);
  }
  if (round(ms / SECOND_MS, 2) < 60) {
    return formatInUnits(ms, DURATION_UNITS);
  }
  const seconds = Math.round(ms / SECOND_MS);
  if (seconds < 60 * 60) {
    return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  }
  const minutes = Math.round(ms / MINUTE_MS);
  if (minutes < 24 * 60) {
    return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  }
  const hours = Math.round(ms / HOUR_MS);
  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

export function formatOffset(ms: number) {
  return ms < 0 ? `-${formatDuration(-ms)}` : `+${formatDuration(ms)}`;
}

export function parseDuration(text: string) {
  const [, amount, unit = "ms"] = durationRe.exec(text) ?? [];
  const msPerUnit = MS_PER_UNIT[unit];
  return isDefined(amount) && isDefined(msPerUnit) ? Number(amount) * msPerUnit : undefined;
}

export function formatAgo(ms: number) {
  if (ms < SECOND_MS) {
    return "just now";
  }
  if (ms < MINUTE_MS) {
    return `${Math.floor(ms / SECOND_MS)}s ago`;
  }
  if (ms < HOUR_MS) {
    return `${Math.floor(ms / MINUTE_MS)}m ago`;
  }
  return `${Math.floor(ms / HOUR_MS)}h ago`;
}

export function formatDay(time: number) {
  return dayFormatter.format(time);
}

export function isSameDay(a: number, b: number) {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

export function formatTime(time: number, precision: keyof typeof TIME_LENGTHS = "millisecond") {
  return timeFormatter.format(time).slice(0, TIME_LENGTHS[precision]);
}
