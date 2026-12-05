import type { DuckDBConnection } from "@duckdb/node-api";
import type { McpServer } from "@modelcontextprotocol/server";

import { registerLogTools } from "./log-tools.ts";
import { registerMetricTools } from "./metric-tools.ts";
import { registerTraceTools } from "./trace-tools.ts";

export function registerTools(server: McpServer, connection: DuckDBConnection) {
  registerTraceTools(server, connection);
  registerMetricTools(server, connection);
  registerLogTools(server, connection);
}
