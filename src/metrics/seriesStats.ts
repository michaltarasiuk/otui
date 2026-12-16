import { isDefined } from "#utils/isDefined.ts";
import { formatInteger, roundSignificant } from "#utils/number.ts";

import { type Distribution, quantile } from "./distribution.ts";
import { latestRate } from "./intervals.ts";
import type { Metric, MetricType } from "./metric.ts";
import { formatMetricRate, formatMetricValue } from "./metricValue.ts";
import type { Series } from "./series.ts";
import { MISSED_EXPORTS_BEFORE_GAP } from "./seriesLines.ts";

type NumberStats = Extract<Series["stats"], { kind: "number" }>;

export const PERCENTILES = ["p50", "p95", "p99"] as const;
export type Percentile = (typeof PERCENTILES)[number];

export const QUANTILES = { p50: 0.5, p95: 0.95, p99: 0.99 } satisfies Record<Percentile, number>;

type StatLabel = "Last" | "Min" | "Max" | "Rate" | "Total" | "Count" | Percentile;

export function statLabels(type: MetricType): StatLabel[] {
  switch (type) {
    case "gauge":
    case "updowncounter":
      return ["Last", "Min", "Max"];
    case "counter":
      return ["Rate", "Total"];
    case "histogram":
    case "exponential_histogram":
      return ["Count", ...PERCENTILES, "Max"];
  }
}

const PERCENTILE_DIGITS = 6;

function percentile(distribution: Distribution, q: number) {
  const value = quantile(distribution, q);
  return isDefined(value) ? roundSignificant(value, PERCENTILE_DIGITS) : value;
}

function distributionSummary(distribution: Distribution) {
  return {
    count: distribution.count,
    sum: distribution.sum,
    min: distribution.min,
    max: distribution.max,
    p50: percentile(distribution, QUANTILES.p50),
    p95: percentile(distribution, QUANTILES.p95),
    p99: percentile(distribution, QUANTILES.p99),
  };
}

function counterSummary(metric: Metric, stats: NumberStats) {
  return { rate_per_second: latestRate(metric, stats.latestPoints), total: stats.value };
}

function valueSummary(stats: NumberStats) {
  return { last: stats.value, min: stats.min, max: stats.max };
}

export function seriesSummary(metric: Metric, { stats }: Series) {
  if (stats.kind === "distribution") {
    return distributionSummary(stats.distribution);
  }
  return metric.type === "counter" ? counterSummary(metric, stats) : valueSummary(stats);
}

function formatStat(value: number | undefined, unit: string) {
  return isDefined(value) ? formatMetricValue(value, unit) : "";
}

export function formatSeriesStats(
  metric: Metric,
  { stats }: Series,
): Partial<Record<StatLabel, string>> {
  if (stats.kind === "distribution") {
    const summary = distributionSummary(stats.distribution);
    return {
      Count: formatInteger(summary.count),
      p50: formatStat(summary.p50, metric.unit),
      p95: formatStat(summary.p95, metric.unit),
      p99: formatStat(summary.p99, metric.unit),
      Max: formatStat(summary.max, metric.unit),
    };
  }
  if (metric.type === "counter") {
    const { rate_per_second: rate, total } = counterSummary(metric, stats);
    return {
      Rate: isDefined(rate) ? formatMetricRate(rate, metric.unit) : "",
      Total: formatStat(total, metric.unit),
    };
  }
  const { last, min, max } = valueSummary(stats);
  return {
    Last: formatStat(last, metric.unit),
    Min: formatStat(min, metric.unit),
    Max: formatStat(max, metric.unit),
  };
}

export function hasStopped({ last_time, spacing_ms }: Series, now: number) {
  return isDefined(spacing_ms) && now - last_time > MISSED_EXPORTS_BEFORE_GAP * spacing_ms;
}
