import { quantile } from "#metrics/distribution.ts";
import { latestRate } from "#metrics/intervals.ts";
import { formatMetricRate, formatMetricValue } from "#metrics/metric-value.ts";
import type { Metric, MetricType } from "#metrics/metric.ts";
import type { Series } from "#metrics/series.ts";
import { isDefined } from "#utils/is-defined.ts";
import { formatInteger } from "#utils/number.ts";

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

export function seriesStats(metric: Metric, { stats }: Series) {
  function format(value: number | null) {
    return isDefined(value) ? formatMetricValue(value, metric.unit) : "";
  }

  if (stats.kind === "distribution") {
    const { distribution } = stats;
    return [
      formatInteger(distribution.count),
      ...PERCENTILES.map(({ quantile: q }) => format(quantile(distribution, q))),
      format(distribution.max),
    ];
  }
  if (metric.type === "counter") {
    const rate = latestRate(metric, stats.latestPoints);
    return [isDefined(rate) ? formatMetricRate(rate, metric.unit) : "", format(stats.value)];
  }
  return [format(stats.value), format(stats.min), format(stats.max)];
}
