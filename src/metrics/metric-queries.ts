import type { DuckDBConnection } from "@duckdb/node-api";
import { queryOptions } from "@tanstack/react-query";

import { isDefined } from "#utils/is-defined.ts";

import type { Metric } from "./metric.ts";
import {
  type MetricQuery,
  readMetricCount,
  readMetricList,
  readMetricSeries,
  readSeriesExemplars,
  readSeriesPoints,
} from "./read-metrics.ts";

const METRIC_LIMIT = 500;

export function metricListQuery(connection: DuckDBConnection, query: MetricQuery) {
  return queryOptions({
    queryKey: ["metrics", query],
    queryFn: async () => {
      const [metrics, totalCount] = await Promise.all([
        readMetricList(connection, query, METRIC_LIMIT),
        readMetricCount(connection),
      ]);
      return { metrics, totalCount };
    },
  });
}

function windowStart(windowMs: number | undefined) {
  return isDefined(windowMs) ? Date.now() - windowMs : undefined;
}

export function metricSeriesQuery(connection: DuckDBConnection, metric: Metric, windowMs?: number) {
  return queryOptions({
    queryKey: ["metrics", metric.metric_id, "series", { windowMs }],
    queryFn: () => readMetricSeries(connection, metric, windowStart(windowMs)),
  });
}

export function seriesPointsQuery(connection: DuckDBConnection, metric: Metric, seriesId: string) {
  return queryOptions({
    queryKey: ["metrics", metric.metric_id, "series", seriesId, "points"],
    queryFn: () => readSeriesPoints(connection, metric, seriesId),
  });
}

export function seriesExemplarsQuery(
  connection: DuckDBConnection,
  metric: Metric,
  seriesId: string | undefined,
  windowMs?: number,
) {
  return queryOptions({
    queryKey: ["metrics", metric.metric_id, "series", seriesId, "exemplars", { windowMs }],
    queryFn: () =>
      isDefined(seriesId)
        ? readSeriesExemplars(connection, metric, seriesId, windowStart(windowMs))
        : [],
  });
}
