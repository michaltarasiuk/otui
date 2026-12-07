import type { DuckDBConnection } from "@duckdb/node-api";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { BY_NAME, type Metric, temporalityLabel } from "#metrics/metric.ts";
import {
  readMetricCount,
  readMetricList,
  readMetricSeries,
  readNamedMetrics,
} from "#metrics/read-metrics.ts";
import type { Series } from "#metrics/series.ts";
import { seriesSummary } from "#metrics/series/series-stats.ts";
import { isDefined } from "#utils/is-defined.ts";
import { compareText } from "#utils/text.ts";

import {
  AttributeObject,
  attributeObject,
  emptyPage,
  errorResult,
  isoTime,
  jsonResult,
  Limit,
  listPage,
  Page,
  READ_ONLY,
  Search,
} from "./results.ts";

const Stat = z.number().nullable().optional();

const MetricList = Page.extend({
  metrics: z.array(
    z.object({
      name: z.string(),
      type: z.string(),
      temporality: z.enum(["delta", "cumulative"]).nullable(),
      unit: z.string(),
      service_name: z.string().nullable(),
      description: z.string(),
      last_time: z.string().nullable(),
      series_count: z.number(),
    }),
  ),
});

const MetricDetails = z.object({
  metrics: z.array(
    z.object({
      name: z.string(),
      type: z.string(),
      unit: z.string(),
      service: z.string().nullable(),
      series: z.array(
        z.object({
          attributes: AttributeObject,
          service: z.string().nullable(),
          first_time: z.string().nullable(),
          last_time: z.string().nullable(),
          rate_per_second: Stat,
          total: Stat,
          last: Stat,
          count: Stat,
          sum: Stat,
          min: Stat,
          max: Stat,
          p50: Stat,
          p95: Stat,
          p99: Stat,
        }),
      ),
      series_hidden: z.number(),
    }),
  ),
});

function metricSummary(metric: Metric) {
  return {
    name: metric.name,
    type: metric.type,
    temporality: temporalityLabel(metric),
    unit: metric.unit,
    service_name: metric.service_name,
    description: metric.description,
    last_time: isoTime(metric.last_time),
    series_count: metric.series_count,
  };
}

function byAttributes(a: Series, b: Series) {
  return compareText(JSON.stringify(a.attributes), JSON.stringify(b.attributes));
}

function seriesResult(metric: Metric, series: Series) {
  return {
    attributes: attributeObject(series.attributes),
    service: attributeObject(series.resource_attributes)["service.name"] ?? null,
    first_time: isoTime(series.first_time),
    last_time: isoTime(series.last_time),
    ...seriesSummary(metric, series),
  };
}

export function registerMetricTools(server: McpServer, connection: DuckDBConnection) {
  server.registerTool(
    "list_metrics",
    {
      title: "List metrics",
      description:
        "Lists metrics. Each metric has its type, unit, service, description, " +
        "number of series, and last update time.",
      inputSchema: z.strictObject({ search: Search, limit: Limit }),
      outputSchema: MetricList,
      annotations: READ_ONLY,
    },
    async ({ search, limit }) => {
      const metrics = await readMetricList(connection, { search, sort: BY_NAME }, limit + 1);
      const { rows, ...page } =
        metrics.length === 0
          ? emptyPage("metric", await readMetricCount(connection))
          : listPage(
              metrics.map((metric) => metricSummary(metric)),
              limit,
              "metric",
            );
      return jsonResult({ metrics: rows, ...page });
    },
  );

  server.registerTool(
    "get_metric",
    {
      title: "Get a metric",
      description:
        "Shows the series of a metric and their attributes. " +
        "Counters show the latest rate per second and the total. " +
        "Gauges and up-down counters show the last value, min, and max. " +
        "Histograms show count, sum, min, max, p50, p95, and p99. " +
        "Series are sorted by attributes. series_hidden counts the series hidden by the limit.",
      inputSchema: z.strictObject({
        name: z.string().describe("Exact metric name, as list_metrics returns it"),
        service: z
          .string()
          .optional()
          .describe("Only the metric from this service, when several services send it"),
        limit: Limit,
      }),
      outputSchema: MetricDetails,
      annotations: READ_ONLY,
    },
    async ({ name, service, limit }) => {
      const metrics = await readNamedMetrics(connection, name, service);
      if (metrics.length === 0) {
        const from = isDefined(service) ? ` from ${service}` : "";
        return errorResult(`No metric named ${name}${from}. list_metrics returns metric names.`);
      }
      const summaries = await Promise.all(
        metrics.map(async (metric) => {
          const series = (await readMetricSeries(connection, metric)).toSorted((a, b) =>
            byAttributes(a, b),
          );
          return {
            name: metric.name,
            type: metric.type,
            unit: metric.unit,
            service: metric.service_name,
            series: series.slice(0, limit).map((one) => seriesResult(metric, one)),
            series_hidden: Math.max(0, series.length - limit),
          };
        }),
      );
      return jsonResult({ metrics: summaries });
    },
  );
}
