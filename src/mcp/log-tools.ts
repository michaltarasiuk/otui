import type { DuckDBConnection } from "@duckdb/node-api";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import type { Log } from "#logs/log.ts";
import { readLogCount, readLogList } from "#logs/read-logs.ts";

import {
  attributeObject,
  emptyResult,
  isoTime,
  Limit,
  listResult,
  READ_ONLY,
  Search,
  shortText,
} from "./results.ts";

function logSummary(log: Log) {
  return {
    time: isoTime(log.time),
    severity: log.severity ?? log.severity_text,
    service: log.service_name,
    body: shortText(log.body),
    trace_id: log.trace_id,
    span_id: log.span_id,
    attributes: attributeObject(log.attributes),
  };
}

export function registerLogTools(server: McpServer, connection: DuckDBConnection) {
  server.registerTool(
    "list_logs",
    {
      title: "List logs",
      description:
        "Logs, newest first, with severity, service, body, attributes, and trace and span IDs.",
      inputSchema: z.strictObject({
        search: Search,
        min_severity: z
          .enum(["TRACE", "DEBUG", "INFO", "WARN", "ERROR", "FATAL"])
          .optional()
          .describe("Only logs at this severity or above"),
        trace_id: z.string().optional().describe("Only logs from this trace"),
        span_id: z.string().optional().describe("Only logs from this span"),
        limit: Limit,
      }),
      annotations: READ_ONLY,
    },
    async ({ search, min_severity, trace_id, span_id, limit }) => {
      const query = { search, minSeverity: min_severity, traceId: trace_id, spanId: span_id };
      const logs = await readLogList(connection, query, limit + 1);
      if (logs.length === 0) {
        return emptyResult("log", await readLogCount(connection));
      }
      return listResult(
        logs.map((log) => logSummary(log)),
        limit,
        "log",
      );
    },
  );
}
