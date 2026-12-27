import type { DuckDBConnection } from "@duckdb/node-api";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { TRACE_SORT_COLUMNS } from "#traces/trace.ts";
import { readTraces, type TraceFilters } from "#traces/traceData.ts";
import { isDefined } from "#utils/isDefined.ts";

import { Limit, Search } from "./inputs.ts";
import { READ_ONLY, createJsonResult } from "./tool.ts";

const Input = z.strictObject({
  search: Search,
  service: z.string().optional().describe("Only traces with a span from this service"),
  operation: z
    .string()
    .optional()
    .describe("Needs service. Only traces with a server or consumer span of this name"),
  errors_only: z.boolean().default(false).describe("Only traces with a failed span"),
  sort: z
    .enum(TRACE_SORT_COLUMNS)
    .default("start_time")
    .describe("Newest start, most spans, most errors, or longest duration first"),
  limit: Limit,
});

const Output = z.object({
  traces: z.array(
    z.object({
      trace_id: z.string(),
      start_time: z.string().nullable(),
      service_name: z.string().nullable(),
      name: z.string(),
      span_count: z.number(),
      error_count: z.number(),
      duration_ms: z.number(),
      operation_span_id: z.string().optional(),
    }),
  ),
});

export function registerListTracesTool(server: McpServer, connection: DuckDBConnection) {
  server.registerTool(
    "list_traces",
    {
      title: "List traces",
      description:
        "List traces, newest first unless sorted otherwise. " +
        "Only traces whose root span has arrived are listed. " +
        "To see a trace's spans, use get_trace.",
      inputSchema: Input,
      outputSchema: Output,
      annotations: READ_ONLY,
    },
    async ({ search, service, operation, errors_only, sort, limit }) => {
      if (isDefined(operation) && !isDefined(service)) {
        throw new Error("operation needs service: an operation is a span name within one service.");
      }

      const filters: TraceFilters = {
        search,
        errorsOnly: errors_only,
        service: isDefined(service) ? { name: service, operation } : undefined,
      };
      const traces = await readTraces(
        connection,
        { filters, sort: { column: sort, descending: true } },
        limit,
      );

      return createJsonResult({
        traces: traces.map((trace) => ({
          trace_id: trace.trace_id,
          start_time: new Date(trace.start_time).toISOString(),
          service_name: trace.service_name,
          name: trace.name,
          span_count: trace.span_count,
          error_count: trace.error_count,
          duration_ms: trace.duration_ms,
          operation_span_id: trace.operation_span_id ?? undefined,
        })),
      });
    },
  );
}
