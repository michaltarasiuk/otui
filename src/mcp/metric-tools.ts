import type { DuckDBConnection } from "@duckdb/node-api";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { quantile } from "#metrics/distribution.ts";
import { latestRate } from "#metrics/intervals.ts";
import { BY_NAME, type Metric } from "#metrics/metric.ts";
import { readMetricList, readMetricSeries, readNamedMetrics } from "#metrics/read-metrics.ts";
import type { Series } from "#metrics/series.ts";
import { isDefined } from "#utils/is-defined.ts";

import {
  attributeObject,
  errorResult,
  isoTime,
  jsonResult,
  Limit,
  listResult,
  READ_ONLY,
  Search,
} from "./results.ts";

function metricSummary(metric: Metric) {
  return { ...metric, last_time: isoTime(metric.last_time) };
}

function seriesSummary(metric: Metric, series: Series) {
  const identity = {
    attributes: attributeObject(series.attributes),
    service: attributeObject(series.resource_attributes)["service.name"] ?? null,
    first_time: isoTime(series.first_time),
    last_time: isoTime(series.last_time),
  };
  if (series.stats.kind === "number") {
    const { value, min, max, latestPoints } = series.stats;
    if (metric.type === "counter") {
      return { ...identity, rate_per_second: latestRate(metric, latestPoints), total: value };
    }
    return { ...identity, last: value, min, max };
  }
  const { distribution } = series.stats;
  return {
    ...identity,
    count: distribution.count,
    sum: distribution.sum,
    min: distribution.min,
    max: distribution.max,
    p50: quantile(distribution, 0.5),
    p95: quantile(distribution, 0.95),
    p99: quantile(distribution, 0.99),
  };
}

export function registerMetricTools(server: McpServer, connection: DuckDBConnection) {
  server.registerTool(
    "list_metrics",
    {
      title: "List metrics",
      description:
        "Metrics with their type, unit, service, description, series count, and last update.",
      inputSchema: z.strictObject({ search: Search, limit: Limit }),
      annotations: READ_ONLY,
    },
    async ({ search, limit }) => {
      const metrics = await readMetricList(connection, { search, sort: BY_NAME }, limit + 1);
      return listResult(
        metrics.map((metric) => metricSummary(metric)),
        limit,
        "metrics",
      );
    },
  );

  server.registerTool(
    "get_metric",
    {
      title: "Get a metric",
      description:
        "A metric's series with their attributes. " +
        "Counters give their latest rate per second and their total, " +
        "gauges and up-down counters their last value, min, and max, " +
        "and histograms their count, sum, min, max, and p50, p95, and p99.",
      inputSchema: z.strictObject({
        name: z.string().describe("Exact metric name, as list_metrics returns it"),
        service: z
          .string()
          .optional()
          .describe("Only the metric from this service, when several services send it"),
      }),
      annotations: READ_ONLY,
    },
    async ({ name, service }) => {
      const metrics = await readNamedMetrics(connection, name, service);
      if (metrics.length === 0) {
        const from = isDefined(service) ? ` from ${service}` : "";
        return errorResult(`No metric named ${name}${from}. list_metrics returns metric names.`);
      }
      const summaries = await Promise.all(
        metrics.map(async (metric) => {
          const series = await readMetricSeries(connection, metric);
          return {
            name: metric.name,
            type: metric.type,
            unit: metric.unit,
            service: metric.service_name,
            series: series.map((one) => seriesSummary(metric, one)),
          };
        }),
      );
      return jsonResult(summaries);
    },
  );
}
