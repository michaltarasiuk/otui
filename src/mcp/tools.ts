import type { DuckDBConnection } from "@duckdb/node-api";
import type { McpServer } from "@modelcontextprotocol/server";

import { registerLogTools } from "./logTools.ts";
import { registerMetricTools } from "./metricTools.ts";
import { registerTraceTools } from "./traceTools.ts";

export function registerTools(server: McpServer, connection: DuckDBConnection) {
  registerTraceTools(server, connection);
  registerMetricTools(server, connection);
  registerLogTools(server, connection);
}
