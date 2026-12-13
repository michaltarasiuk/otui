import type { DuckDBConnection } from "@duckdb/node-api";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { BY_NAME, temporalityLabel, type Metric } from "#metrics/metric.ts";
import {
  readMetricCount,
  readMetricList,
  readMetricSeries,
  readNamedMetrics,
} from "#metrics/readMetrics.ts";
import type { Series } from "#metrics/series.ts";
import { seriesSummary } from "#metrics/seriesStats.ts";
import { isDefined } from "#utils/isDefined.ts";
import { compareText } from "#utils/text.ts";

import {
  AttributeObject,
  attributeObject,
  emptyPage,
  isoTime,
  jsonResult,
  Limit,
  page,
  Page,
  READ_ONLY,
  Search,
  toolError,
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

function listedMetric(metric: Metric) {
  return {
    name: metric.name,
    type: metric.type,
    temporality: temporalityLabel(metric) ?? null,
    unit: metric.unit,
    service_name: metric.service_name,
    description: metric.description,
    last_time: isoTime(metric.last_time),
    series_count: metric.series_count,
  };
}

function noMetricMessage(name: string, service: string | undefined) {
  const from = isDefined(service) ? ` from ${service}` : "";
  return `No metric named ${name}${from}. list_metrics returns metric names.`;
}

function compareAttributes(a: Series, b: Series) {
  return compareText(JSON.stringify(a.attributes), JSON.stringify(b.attributes));
}

function seriesService(series: Series) {
  const service = series.resource_attributes.find(({ key }) => key === "service.name");
  return service?.value ?? null;
}

function seriesDetails(metric: Metric, series: Series) {
  return {
    attributes: attributeObject(series.attributes),
    service: seriesService(series),
    first_time: isoTime(series.first_time),
    last_time: isoTime(series.last_time),
    ...seriesSummary(metric, series),
  };
}

async function metricDetails(connection: DuckDBConnection, metric: Metric, limit: number) {
  const series: Series[] = await readMetricSeries(connection, metric);
  const shown = series.toSorted((a, b) => compareAttributes(a, b)).slice(0, limit);
  return {
    name: metric.name,
    type: metric.type,
    unit: metric.unit,
    service: metric.service_name,
    series: shown.map((one) => seriesDetails(metric, one)),
    series_hidden: series.length - shown.length,
  };
}

const ListMetricsInput = z.strictObject({ search: Search, limit: Limit });

async function listMetrics(
  connection: DuckDBConnection,
  { search, limit }: z.infer<typeof ListMetricsInput>,
) {
  const metrics = await readMetricList(connection, { search, sort: BY_NAME }, limit + 1);
  if (metrics.length === 0) {
    const storedCount = await readMetricCount(connection);
    return jsonResult({ metrics: [], ...emptyPage(storedCount, "metric") });
  }
  return jsonResult({
    metrics: metrics.slice(0, limit).map((metric) => listedMetric(metric)),
    ...page(metrics.length, limit, "metric"),
  });
}

const GetMetricInput = z.strictObject({
  name: z.string().describe("Exact metric name, as list_metrics returns it"),
  service: z
    .string()
    .optional()
    .describe("Only the metric from this service, when several services send it"),
  limit: Limit,
});

async function getMetric(
  connection: DuckDBConnection,
  { name, service, limit }: z.infer<typeof GetMetricInput>,
) {
  const metrics = await readNamedMetrics(connection, name, service);
  if (metrics.length === 0) {
    return toolError(noMetricMessage(name, service));
  }
  const details = await Promise.all(
    metrics.map((metric) => metricDetails(connection, metric, limit)),
  );
  return jsonResult({ metrics: details });
}

export function registerMetricTools(server: McpServer, connection: DuckDBConnection) {
  server.registerTool(
    "list_metrics",
    {
      title: "List metrics",
      description:
        "Lists metrics. Each metric has its type, unit, service, description, " +
        "number of series, and last update time.",
      inputSchema: ListMetricsInput,
      outputSchema: MetricList,
      annotations: READ_ONLY,
    },
    (input) => listMetrics(connection, input),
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
      inputSchema: GetMetricInput,
      outputSchema: MetricDetails,
      annotations: READ_ONLY,
    },
    (input) => getMetric(connection, input),
  );
}
