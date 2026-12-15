import type { DuckDBConnection } from "@duckdb/node-api";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import type { Log } from "#logs/log.ts";
import { readLogCount, readLogs } from "#logs/logData.ts";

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
  truncateText,
} from "./results.ts";

const LogList = Page.extend({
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

function listedLog(log: Log) {
  return {
    time: isoTime(log.time),
    severity: log.severity ?? log.severity_text,
    service: log.service_name,
    body: truncateText(log.body),
    trace_id: log.trace_id,
    span_id: log.span_id,
    attributes: attributeObject(log.attributes),
  };
}

const ListLogsInput = z.strictObject({
  search: Search,
  min_severity: z
    .enum(["TRACE", "DEBUG", "INFO", "WARN", "ERROR", "FATAL"])
    .optional()
    .describe("Only logs at this severity or above"),
  trace_id: z.string().optional().describe("Only logs from this trace"),
  span_id: z.string().optional().describe("Only logs from this span"),
  limit: Limit,
});

async function listLogs(
  connection: DuckDBConnection,
  { search, min_severity, trace_id, span_id, limit }: z.infer<typeof ListLogsInput>,
) {
  const logs = await readLogs(
    connection,
    { filters: { search, minSeverity: min_severity, traceId: trace_id, spanId: span_id } },
    limit + 1,
  );
  if (logs.length === 0) {
    const storedCount = await readLogCount(connection);
    return jsonResult({ logs: [], ...emptyPage(storedCount, "log") });
  }
  return jsonResult({
    logs: logs.slice(0, limit).map((log) => listedLog(log)),
    ...page(logs.length, limit, "log"),
  });
}

export function registerLogTools(server: McpServer, connection: DuckDBConnection) {
  server.registerTool(
    "list_logs",
    {
      title: "List logs",
      description:
        "Lists logs, newest first. Each log has its severity, service, body, attributes, " +
        "and trace and span IDs.",
      inputSchema: ListLogsInput,
      outputSchema: LogList,
      annotations: READ_ONLY,
    },
    (input) => listLogs(connection, input),
  );
}
