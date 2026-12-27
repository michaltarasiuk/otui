import { z } from "zod";

import { Timestamp } from "#telemetry/timestamp.ts";
import type { Sort } from "#ui/table/sort.ts";

export const METRIC_TYPES = [
  "gauge",
  "counter",
  "updowncounter",
  "histogram",
  "exponential_histogram",
] as const;
export type MetricType = (typeof METRIC_TYPES)[number];

const TYPE_LABELS = {
  gauge: "gauge",
  counter: "counter",
  updowncounter: "updowncounter",
  histogram: "histogram",
  exponential_histogram: "exp histogram",
} satisfies Record<MetricType, string>;

const TEMPORALITY_DELTA = 1;
const TEMPORALITY_CUMULATIVE = 2;

export const Metric = z.object({
  metric_id: z.string(),
  type: z.enum(METRIC_TYPES),
  temporality: z.number().nullable(),
  name: z.string(),
  unit: z.string(),
  service_name: z.string().nullable(),
  description: z.string(),
  last_time: Timestamp,
  series_count: z.number(),
});
export type Metric = z.infer<typeof Metric>;

export const METRIC_SORT_COLUMNS = ["name", "series_count", "last_time"] as const;
type MetricSortColumn = (typeof METRIC_SORT_COLUMNS)[number];

export type MetricSort = Sort<MetricSortColumn>;

export const BY_NAME: MetricSort = { column: "name", descending: false };

export function getTypeLabel(type: MetricType) {
  return TYPE_LABELS[type];
}

export function isDeltaMetric(metric: Metric) {
  return metric.temporality === TEMPORALITY_DELTA;
}

export function getTemporalityLabel(metric: Metric) {
  switch (metric.temporality) {
    case TEMPORALITY_DELTA:
      return "delta";
    case TEMPORALITY_CUMULATIVE:
      return "cumulative";
    default:
      return undefined;
  }
}
