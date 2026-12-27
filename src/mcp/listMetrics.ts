import type { DuckDBConnection } from "@duckdb/node-api";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { BY_NAME, METRIC_TYPES, getTemporalityLabel } from "#metrics/metric.ts";
import { readMetrics } from "#metrics/metricData.ts";

import { Limit, Search } from "./inputs.ts";
import { READ_ONLY, createJsonResult } from "./tool.ts";

const Input = z.strictObject({ search: Search, limit: Limit });

const Output = z.object({
  metrics: z.array(
    z.object({
      name: z.string(),
      type: z.enum(METRIC_TYPES),
      temporality: z.enum(["delta", "cumulative"]).nullable(),
      unit: z.string(),
      service_name: z.string().nullable(),
      description: z.string(),
      last_time: z.string().nullable(),
      series_count: z.number(),
    }),
  ),
});

export function registerListMetricsTool(server: McpServer, connection: DuckDBConnection) {
  server.registerTool(
    "list_metrics",
    {
      title: "List metrics",
      description:
        "List metrics by name, with their type, unit, service, and number of series. " +
        "To see a metric's values, use get_metric.",
      inputSchema: Input,
      outputSchema: Output,
      annotations: READ_ONLY,
    },
    async ({ search, limit }) => {
      const metrics = await readMetrics(connection, { search, sort: BY_NAME }, limit);

      return createJsonResult({
        metrics: metrics.map((metric) => ({
          name: metric.name,
          type: metric.type,
          temporality: getTemporalityLabel(metric) ?? null,
          unit: metric.unit,
          service_name: metric.service_name,
          description: metric.description,
          last_time: new Date(metric.last_time).toISOString(),
          series_count: metric.series_count,
        })),
      });
    },
  );
}
