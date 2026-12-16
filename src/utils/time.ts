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

const durationRe = /^(\d+(?:\.\d+)?)(ns|us|µs|ms|s|m|h)?$/;

const AGE_UNITS = [
  ["h", HOUR_MS],
  ["m", MINUTE_MS],
  ["s", SECOND_MS],
] as const;

type Precision = "minute" | "second" | "millisecond";

export function formatDuration(ms: number) {
  if (ms < 0) {
    throw new RangeError(`Duration must not be negative: ${ms}ms`);
  }
  if (round(ms / SECOND_MS, 2) < MINUTE_MS / SECOND_MS) {
    return formatInUnits(ms, DURATION_UNITS);
  }
  const seconds = Math.round(ms / SECOND_MS);
  if (seconds < HOUR_MS / SECOND_MS) {
    return formatInTwoUnits(seconds, 60, "m", "s");
  }
  const minutes = Math.round(ms / MINUTE_MS);
  if (minutes < DAY_MS / MINUTE_MS) {
    return formatInTwoUnits(minutes, 60, "h", "m");
  }
  return formatInTwoUnits(Math.round(ms / HOUR_MS), 24, "d", "h");
}

function formatInTwoUnits(total: number, perLarger: number, larger: string, smaller: string) {
  return `${Math.floor(total / perLarger)}${larger} ${total % perLarger}${smaller}`;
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
  const unit = AGE_UNITS.find(([, size]) => ms >= size);
  if (!isDefined(unit)) {
    return "just now";
  }
  const [suffix, size] = unit;
  return `${Math.floor(ms / size)}${suffix} ago`;
}

function pad(value: number, width = 2) {
  return String(value).padStart(width, "0");
}

export function formatDay(time: number) {
  return dayFormatter.format(time);
}

export function isSameDay(a: number, b: number) {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

export function formatTime(time: number, precision: Precision = "millisecond") {
  const date = new Date(time);
  const withMinutes = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  if (precision === "minute") {
    return withMinutes;
  }
  const withSeconds = `${withMinutes}:${pad(date.getSeconds())}`;
  if (precision === "second") {
    return withSeconds;
  }
  return `${withSeconds}.${pad(date.getMilliseconds(), 3)}`;
}
