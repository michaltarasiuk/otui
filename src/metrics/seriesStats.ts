import { isDefined } from "#utils/isDefined.ts";
import { formatInteger, roundSignificant } from "#utils/number.ts";

import { type Distribution, quantile } from "./distribution.ts";
import { latestRate } from "./intervals.ts";
import type { Metric, MetricType } from "./metric.ts";
import { formatMetricRate, formatMetricValue } from "./metricValue.ts";
import type { Series } from "./series.ts";
import { MISSED_EXPORTS_BEFORE_GAP } from "./seriesLines.ts";

type NumberStats = Extract<Series["stats"], { kind: "number" }>;

export const PERCENTILES = [
  { key: "p50", quantile: 0.5 },
  { key: "p95", quantile: 0.95 },
  { key: "p99", quantile: 0.99 },
] as const;

export function statLabels(type: MetricType) {
  switch (type) {
    case "gauge":
    case "updowncounter":
      return ["Last", "Min", "Max"];
    case "counter":
      return ["Rate", "Total"];
    case "histogram":
    case "exponential_histogram":
      return ["Count", ...PERCENTILES.map(({ key }) => key), "Max"];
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
    p50: percentile(distribution, 0.5),
    p95: percentile(distribution, 0.95),
    p99: percentile(distribution, 0.99),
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

export function formatSeriesStats(metric: Metric, { stats }: Series) {
  if (stats.kind === "distribution") {
    const summary = distributionSummary(stats.distribution);
    return [
      formatInteger(summary.count),
      ...PERCENTILES.map(({ key }) => formatStat(summary[key], metric.unit)),
      formatStat(summary.max, metric.unit),
    ];
  }
  if (metric.type === "counter") {
    const { rate_per_second: rate, total } = counterSummary(metric, stats);
    return [
      isDefined(rate) ? formatMetricRate(rate, metric.unit) : "",
      formatStat(total, metric.unit),
    ];
  }
  const { last, min, max } = valueSummary(stats);
  return [
    formatStat(last, metric.unit),
    formatStat(min, metric.unit),
    formatStat(max, metric.unit),
  ];
}

export function hasStopped({ last_time, spacing_ms }: Series, now: number) {
  return isDefined(spacing_ms) && now - last_time > MISSED_EXPORTS_BEFORE_GAP * spacing_ms;
}
