import type { DuckDBConnection } from "@duckdb/node-api";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { type Metric, METRIC_TYPES } from "#metrics/metric.ts";
import { readMetricsByName, readSeries } from "#metrics/metricData.ts";
import type { Series } from "#metrics/series.ts";
import { getSeriesSummary } from "#metrics/seriesStats.ts";
import { compareText } from "#utils/text.ts";

import { AttributeObject, toAttributeObject } from "./attributes.ts";
import { Limit } from "./inputs.ts";
import { READ_ONLY, createJsonResult } from "./tool.ts";

const Stat = z.number().nullish();

const Input = z.strictObject({
  name: z.string().describe("Exact metric name, as list_metrics returns it"),
  service: z
    .string()
    .optional()
    .describe("Only the metric from this service, when several services send it"),
  limit: Limit,
});

const Output = z.object({
  metrics: z.array(
    z.object({
      name: z.string(),
      type: z.enum(METRIC_TYPES),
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

function compareSeries(a: Series, b: Series) {
  return (
    compareText(JSON.stringify(a.attributes), JSON.stringify(b.attributes)) ||
    compareText(a.series_id, b.series_id)
  );
}

async function readMetricDetails(connection: DuckDBConnection, metric: Metric, limit: number) {
  const series: Series[] = await readSeries(connection, metric);
  const visibleSeries = series.toSorted(compareSeries).slice(0, limit);

  return {
    name: metric.name,
    type: metric.type,
    unit: metric.unit,
    service: metric.service_name,
    series: visibleSeries.map((row) => ({
      attributes: toAttributeObject(row.attributes),
      service: row.resource_attributes.find(({ key }) => key === "service.name")?.value ?? null,
      first_time: new Date(row.first_time).toISOString(),
      last_time: new Date(row.last_time).toISOString(),
      ...getSeriesSummary(metric, row),
    })),
    series_hidden: series.length - visibleSeries.length,
  };
}

export function registerGetMetricTool(server: McpServer, connection: DuckDBConnection) {
  server.registerTool(
    "get_metric",
    {
      title: "Get a metric",
      description:
        "Get a metric's series with their stats, sorted by attributes. " +
        "Counters have the latest rate per second and the total. " +
        "Gauges and updowncounters have the last value, min, and max. " +
        "Histograms have count, sum, min, max, p50, p95, and p99.",
      inputSchema: Input,
      outputSchema: Output,
      annotations: READ_ONLY,
    },
    async ({ name, service, limit }) => {
      const metrics = await readMetricsByName(connection, name, service);

      if (metrics.length === 0) {
        throw new Error("No metric matches. list_metrics returns metric names and their services.");
      }

      const details = await Promise.all(
        metrics.map((metric) => readMetricDetails(connection, metric, limit)),
      );
      return createJsonResult({ metrics: details });
    },
  );
}
