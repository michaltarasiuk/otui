import { formatDuration, formatBytes } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";
import { DAY_MS, HOUR_MS, MINUTE_MS, SECOND_MS } from "#utils/time.ts";

const MS_PER_UNIT: Record<string, number> = {
  ns: 1e-6,
  us: 1e-3,
  ms: 1,
  s: SECOND_MS,
  min: MINUTE_MS,
  h: HOUR_MS,
  d: DAY_MS,
};

const BYTES_PER_UNIT: Record<string, number> = {
  By: 1,
  kBy: 1e3,
  MBy: 1e6,
  GBy: 1e9,
  TBy: 1e12,
  KiBy: 1024,
  MiBy: 1024 ** 2,
  GiBy: 1024 ** 3,
  TiBy: 1024 ** 4,
};

const EMPTY_UNITS = new Set(["", "1"]);
const bracesUnitRe = /^\{[^}]*\}$/;
const PER_SECOND = "/s";

const MIN_COMPACT_VALUE = 1e6;
const MIN_ROUNDED_VALUE = 1000;

const compactFormatter = new Intl.NumberFormat(undefined, {
  notation: "compact",
  minimumSignificantDigits: 3,
  maximumSignificantDigits: 3,
});
const integerFormatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
const fractionFormatter = new Intl.NumberFormat(undefined, { maximumSignificantDigits: 3 });

function formatNumber(value: number) {
  const absoluteValue = Math.abs(value);
  if (absoluteValue >= MIN_COMPACT_VALUE) {
    return compactFormatter.format(value);
  }
  if (absoluteValue >= MIN_ROUNDED_VALUE || Number.isInteger(value)) {
    return integerFormatter.format(value);
  }
  return fractionFormatter.format(value);
}

export function formatMetricValue(value: number, unit: string): string {
  if (value < 0) {
    return `-${formatMetricValue(-value, unit)}`;
  }
  if (unit.endsWith(PER_SECOND)) {
    return formatMetricRate(value, unit.slice(0, -PER_SECOND.length));
  }
  const msPerUnit = MS_PER_UNIT[unit];
  if (isDefined(msPerUnit)) {
    return formatDuration(value * msPerUnit);
  }
  const bytesPerUnit = BYTES_PER_UNIT[unit];
  if (isDefined(bytesPerUnit)) {
    return formatBytes(value * bytesPerUnit);
  }
  if (EMPTY_UNITS.has(unit) || bracesUnitRe.test(unit)) {
    return formatNumber(value);
  }
  if (unit === "%") {
    return `${formatNumber(value)}%`;
  }
  return `${formatNumber(value)} ${unit}`;
}

function isKnownUnit(unit: string) {
  return (
    isDefined(MS_PER_UNIT[unit]) ||
    isDefined(BYTES_PER_UNIT[unit]) ||
    EMPTY_UNITS.has(unit) ||
    bracesUnitRe.test(unit) ||
    unit === "%"
  );
}

export function removeCustomUnit(unit: string) {
  const baseUnit = unit.endsWith(PER_SECOND) ? unit.slice(0, -PER_SECOND.length) : unit;
  return isKnownUnit(baseUnit) ? unit : "";
}

export function formatMetricRate(perSecond: number, unit: string) {
  return `${formatMetricValue(perSecond, unit)}${PER_SECOND}`;
}
