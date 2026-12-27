import type { DuckDBConnection } from "@duckdb/node-api";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { readLogs, type LogFilters } from "#logs/logData.ts";
import { SEVERITY_LEVELS } from "#logs/severity.ts";
import { isDefined } from "#utils/isDefined.ts";

import { AttributeObject, toAttributeObject } from "./attributes.ts";
import { Limit, Search } from "./inputs.ts";
import { READ_ONLY, createJsonResult } from "./tool.ts";

const Input = z.strictObject({
  search: Search,
  min_severity: z.enum(SEVERITY_LEVELS).optional().describe("Only logs at this severity or above"),
  trace_id: z.string().optional().describe("Only logs from this trace"),
  span_id: z.string().optional().describe("Only logs from this span"),
  limit: Limit,
});

const Output = z.object({
  logs: z.array(
    z.object({
      time: z.string().nullable(),
      severity: z.string().nullable(),
      service: z.string().nullable(),
      body: z.string().nullable(),
      trace_id: z.string().nullable(),
      span_id: z.string().nullable(),
      attributes: AttributeObject,
    }),
  ),
});

export function registerListLogsTool(server: McpServer, connection: DuckDBConnection) {
  server.registerTool(
    "list_logs",
    {
      title: "List logs",
      description:
        "List logs, newest first, with their severity, service, body, and attributes. " +
        "To see the logs of one trace or span, pass its ID.",
      inputSchema: Input,
      outputSchema: Output,
      annotations: READ_ONLY,
    },
    async ({ search, min_severity, trace_id, span_id, limit }) => {
      const filters: LogFilters = {
        search,
        minSeverity: min_severity,
        traceId: trace_id,
        spanId: span_id,
      };
      const logs = await readLogs(connection, { filters }, limit);

      return createJsonResult({
        logs: logs.map((log) => ({
          time: isDefined(log.time) ? new Date(log.time).toISOString() : null,
          severity: log.severity ?? log.severity_text,
          service: log.service_name,
          body: log.body,
          trace_id: log.trace_id,
          span_id: log.span_id,
          attributes: toAttributeObject(log.attributes),
        })),
      });
    },
  );
}
