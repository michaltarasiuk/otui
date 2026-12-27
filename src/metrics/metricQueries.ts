import type { DuckDBConnection } from "@duckdb/node-api";
import { queryOptions } from "@tanstack/react-query";

import { isDefined } from "#utils/isDefined.ts";

import type { Metric } from "./metric.ts";
import {
  type MetricListView,
  readMetricCount,
  readMetrics,
  readSeries,
  readExemplars,
  readSeriesPoints,
} from "./metricData.ts";

const METRIC_LIMIT = 500;

export function metricListOptions(connection: DuckDBConnection, view: MetricListView) {
  return queryOptions({
    queryKey: ["metrics", "list", view],
    async queryFn() {
      const [metrics, totalCount] = await Promise.all([
        readMetrics(connection, view, METRIC_LIMIT),
        readMetricCount(connection),
      ]);
      return { metrics, totalCount };
    },
  });
}

function getWindowStart(windowMs: number | undefined) {
  return isDefined(windowMs) ? Date.now() - windowMs : undefined;
}

export function seriesOptions(connection: DuckDBConnection, metric: Metric, windowMs?: number) {
  return queryOptions({
    queryKey: ["metrics", metric.metric_id, "series", { windowMs }],
    queryFn() {
      return readSeries(connection, metric, getWindowStart(windowMs));
    },
  });
}

export function seriesPointsOptions(
  connection: DuckDBConnection,
  metric: Metric,
  seriesId: string,
) {
  return queryOptions({
    queryKey: ["metrics", metric.metric_id, "series", seriesId, "points"],
    queryFn() {
      return readSeriesPoints(connection, metric, seriesId);
    },
  });
}

export function exemplarsOptions(
  connection: DuckDBConnection,
  metric: Metric,
  seriesId: string,
  windowMs?: number,
) {
  return queryOptions({
    queryKey: ["metrics", metric.metric_id, "series", seriesId, "exemplars", { windowMs }],
    queryFn() {
      return readExemplars(connection, metric, seriesId, getWindowStart(windowMs));
    },
  });
}
