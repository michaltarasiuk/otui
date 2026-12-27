import type { DuckDBConnection } from "@duckdb/node-api";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { formatTraceOutline } from "#traces/traceOutline.ts";

import { readTrace } from "./readTrace.ts";
import { READ_ONLY, createTextResult } from "./tool.ts";

const MAX_SPANS = 200;

const Input = z.strictObject({
  trace_id: z.string().describe("Trace ID, as list_traces or list_logs returns it"),
});

export function registerGetTraceTool(server: McpServer, connection: DuckDBConnection) {
  server.registerTool(
    "get_trace",
    {
      title: "Get a trace",
      description:
        "Get a trace as a tree of its spans, with the critical path and errors marked. " +
        "Large traces show only the critical path and the spans with errors. " +
        "To see a span's attributes, events, and links, use get_span.",
      inputSchema: Input,
      annotations: READ_ONLY,
    },
    async ({ trace_id }) => {
      const { spans } = await readTrace(connection, trace_id);

      return createTextResult(formatTraceOutline(trace_id, spans, MAX_SPANS));
    },
  );
}
