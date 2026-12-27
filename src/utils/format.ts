import { isDefined } from "./isDefined.ts";
import { HOUR_MS, MINUTE_MS, SECOND_MS } from "./time.ts";

interface Unit {
  suffix: string;
  size: number;
  digits: number;
}

const DURATION_UNITS: readonly [Unit, ...Unit[]] = [
  { suffix: "µs", size: 1e-3, digits: 0 },
  { suffix: "ms", size: 1, digits: 1 },
  { suffix: "s", size: SECOND_MS, digits: 2 },
];

const BYTE_UNITS: readonly [Unit, ...Unit[]] = [
  { suffix: " B", size: 1, digits: 0 },
  { suffix: " KiB", size: 1024, digits: 1 },
  { suffix: " MiB", size: 1024 ** 2, digits: 1 },
  { suffix: " GiB", size: 1024 ** 3, digits: 1 },
  { suffix: " TiB", size: 1024 ** 4, digits: 1 },
  { suffix: " PiB", size: 1024 ** 5, digits: 1 },
  { suffix: " EiB", size: 1024 ** 6, digits: 1 },
];

const integerFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

const timeFormatters = {
  minute: new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }),
  second: new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }),
  millisecond: new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    fractionalSecondDigits: 3,
  }),
};

function round(value: number, digits: number) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function formatWithUnit(value: number, units: readonly [Unit, ...Unit[]]) {
  const unit =
    units.findLast((unit, i) => {
      const smaller = units[i - 1];
      return (
        !isDefined(smaller) ||
        round(value / smaller.size, smaller.digits) >= unit.size / smaller.size
      );
    }) ?? units[0];
  return `${round(value / unit.size, unit.digits).toFixed(unit.digits)}${unit.suffix}`;
}

export function formatInteger(value: number) {
  return integerFormatter.format(value);
}

export function formatCount(count: number, item: string, plural = `${item}s`) {
  return `${formatInteger(count)} ${count === 1 ? item : plural}`;
}

export function formatFilteredCount(visible: number, total: number, item: string) {
  const all = formatCount(total, item);
  return visible === total ? all : `${formatInteger(visible)} of ${all}`;
}

export function formatBytes(bytes: number) {
  return formatWithUnit(bytes, BYTE_UNITS);
}

export function formatDuration(ms: number) {
  if (ms < 0) {
    throw new RangeError(`Duration must not be negative: ${ms}ms`);
  }
  if (round(ms / SECOND_MS, 2) < 60) {
    return formatWithUnit(ms, DURATION_UNITS);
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

export function formatSignedDuration(ms: number) {
  return ms < 0 ? `-${formatDuration(-ms)}` : `+${formatDuration(ms)}`;
}

export function formatTimeAgo(ms: number) {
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

export function formatTime(time: number, precision: keyof typeof timeFormatters = "millisecond") {
  return timeFormatters[precision].format(time);
}

export function formatJson(text: string) {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === "object" && isDefined(value) ? JSON.stringify(value, null, 2) : text;
  } catch {
    return text;
  }
}

export function shortenId(id: string) {
  return id.slice(0, 8);
}
