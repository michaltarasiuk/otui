import type { DuckDBConnection } from "@duckdb/node-api";
import {
  createMcpHandler,
  hostHeaderValidationResponse,
  localhostAllowedHostnames,
  localhostAllowedOrigins,
  type McpHttpHandler,
  McpServer,
  originValidationResponse,
} from "@modelcontextprotocol/server";

import { getErrorMessage, UserError } from "#utils/error.ts";

import { registerCompareTracesTool } from "./compareTraces.ts";
import { registerGetMetricTool } from "./getMetric.ts";
import { registerGetSpanTool } from "./getSpan.ts";
import { registerGetTraceTool } from "./getTrace.ts";
import { registerListLogsTool } from "./listLogs.ts";
import { registerListMetricsTool } from "./listMetrics.ts";
import { registerListTracesTool } from "./listTraces.ts";

const LOCALHOST = "127.0.0.1";

const MCP_PATH = "/mcp";

const INSTRUCTIONS =
  "otui keeps the OpenTelemetry traces, metrics, and logs it receives in memory for a limited time. " +
  "Start with a list tool, then use the IDs and names it returns. " +
  "list_traces gives trace IDs for get_trace, compare_traces, and list_logs. " +
  "get_trace gives span IDs for get_span. " +
  "list_metrics gives names for get_metric.";

function createServer(connection: DuckDBConnection, version: string) {
  const server = new McpServer({ name: "otui", version }, { instructions: INSTRUCTIONS });

  registerListTracesTool(server, connection);
  registerGetTraceTool(server, connection);
  registerCompareTracesTool(server, connection);
  registerGetSpanTool(server, connection);
  registerListMetricsTool(server, connection);
  registerGetMetricTool(server, connection);
  registerListLogsTool(server, connection);

  return server;
}

function handleRequest(handler: McpHttpHandler, request: Request) {
  const errorResponse =
    hostHeaderValidationResponse(request, localhostAllowedHostnames()) ??
    originValidationResponse(request, localhostAllowedOrigins());

  return errorResponse ?? handler.fetch(request);
}

function startHttpServer(handler: McpHttpHandler, port: number) {
  try {
    return Bun.serve({
      hostname: LOCALHOST,
      port,
      idleTimeout: 0,
      routes: {
        [MCP_PATH](request) {
          return handleRequest(handler, request);
        },
      },
      fetch() {
        return new Response("Not found", { status: 404 });
      },
    });
  } catch (error) {
    throw new UserError(
      `couldn't serve MCP on ${LOCALHOST}:${port}; pick another port with --mcp-port\n` +
        getErrorMessage(error),
      { cause: error },
    );
  }
}

interface McpServerOptions {
  connection: DuckDBConnection;
  port: number;
  version: string;
}

export function startMcpServer({ connection, port, version }: McpServerOptions) {
  const handler = createMcpHandler(() => createServer(connection, version));
  const httpServer = startHttpServer(handler, port);

  return {
    url: `http://${LOCALHOST}:${httpServer.port}${MCP_PATH}`,
    async [Symbol.asyncDispose]() {
      await handler.close();
      await httpServer.stop(true);
    },
  };
}
