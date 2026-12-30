import { assertNever } from "#utils/error.ts";
import { formatInteger } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";

import { type Distribution, getQuantile } from "./distribution.ts";
import { getLatestRate } from "./intervals.ts";
import type { Metric, MetricType } from "./metric.ts";
import { formatMetricRate, formatMetricValue } from "./metricValue.ts";
import type { Series } from "./series.ts";
import { MAX_MISSED_EXPORTS } from "./seriesLines.ts";

type NumberStats = Extract<Series["stats"], { kind: "number" }>;

export const PERCENTILES = ["p50", "p95", "p99"] as const;
export type Percentile = (typeof PERCENTILES)[number];

export const QUANTILES = { p50: 0.5, p95: 0.95, p99: 0.99 } satisfies Record<Percentile, number>;

type StatLabel = "Last" | "Min" | "Max" | "Rate" | "Total" | "Count" | Percentile;

export function getStatLabels(type: MetricType): StatLabel[] {
  switch (type) {
    case "gauge":
    case "updowncounter":
      return ["Last", "Min", "Max"];
    case "counter":
      return ["Rate", "Total"];
    case "histogram":
    case "exponential_histogram":
      return ["Count", ...PERCENTILES, "Max"];
    default:
      return assertNever(type);
  }
}

const PERCENTILE_DIGITS = 6;

function getPercentile(distribution: Distribution, quantile: number) {
  const value = getQuantile(distribution, quantile);
  return isDefined(value) ? Number(value.toPrecision(PERCENTILE_DIGITS)) : value;
}

function getDistributionSummary(distribution: Distribution) {
  return {
    count: distribution.count,
    sum: distribution.sum,
    min: distribution.min,
    max: distribution.max,
    p50: getPercentile(distribution, QUANTILES.p50),
    p95: getPercentile(distribution, QUANTILES.p95),
    p99: getPercentile(distribution, QUANTILES.p99),
  };
}

function getCounterSummary(metric: Metric, stats: NumberStats) {
  return { rate_per_second: getLatestRate(metric, stats.latestPoints), total: stats.value };
}

function getValueSummary(stats: NumberStats) {
  return { last: stats.value, min: stats.min, max: stats.max };
}

export function getSeriesSummary(metric: Metric, { stats }: Series) {
  if (stats.kind === "distribution") {
    return getDistributionSummary(stats.distribution);
  }
  return metric.type === "counter" ? getCounterSummary(metric, stats) : getValueSummary(stats);
}

const MISSING_STAT = "-";

function formatStat(value: number | undefined, unit: string) {
  return isDefined(value) ? formatMetricValue(value, unit) : MISSING_STAT;
}

export function formatSeriesStats(
  metric: Metric,
  { stats }: Series,
): Partial<Record<StatLabel, string>> {
  if (stats.kind === "distribution") {
    const { distribution } = stats;
    return {
      Count: formatInteger(distribution.count),
      p50: formatStat(getQuantile(distribution, QUANTILES.p50), metric.unit),
      p95: formatStat(getQuantile(distribution, QUANTILES.p95), metric.unit),
      p99: formatStat(getQuantile(distribution, QUANTILES.p99), metric.unit),
      Max: formatStat(distribution.max, metric.unit),
    };
  }
  if (metric.type === "counter") {
    const { rate_per_second: rate, total } = getCounterSummary(metric, stats);
    return {
      Rate: isDefined(rate) ? formatMetricRate(rate, metric.unit) : MISSING_STAT,
      Total: formatStat(total, metric.unit),
    };
  }
  const { last, min, max } = getValueSummary(stats);
  return {
    Last: formatStat(last, metric.unit),
    Min: formatStat(min, metric.unit),
    Max: formatStat(max, metric.unit),
  };
}

export function hasStopped({ last_time, gap_ms }: Series, nowMs: number) {
  return isDefined(gap_ms) && nowMs - last_time > MAX_MISSED_EXPORTS * gap_ms;
}
