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
import dedent from "dedent";

import { errorMessage } from "#utils/errorMessage.ts";
import { LOOPBACK_HOST } from "#utils/loopback.ts";
import { StartupError } from "#utils/startupError.ts";

import { registerTools } from "./tools.ts";

const INSTRUCTIONS = dedent`
  otui keeps the OpenTelemetry traces, metrics, and logs it receives in memory for a limited time.
  Start with a list tool, then use the IDs and names it returns.
  list_traces gives trace IDs for get_trace, compare_traces, and list_logs.
  get_trace gives span IDs for get_span. list_metrics gives names for get_metric.
`;

function createServer(connection: DuckDBConnection, version: string) {
  const server = new McpServer({ name: "otui", version }, { instructions: INSTRUCTIONS });
  registerTools(server, connection);
  return server;
}

function respond(handler: McpHttpHandler, request: Request) {
  const rejected =
    hostHeaderValidationResponse(request, localhostAllowedHostnames()) ??
    originValidationResponse(request, localhostAllowedOrigins());
  return rejected ?? handler.fetch(request);
}

interface McpServerOptions {
  connection: DuckDBConnection;
  port: number;
  version: string;
}

export function startMcpServer({ connection, port, version }: McpServerOptions) {
  const handler = createMcpHandler(() => createServer(connection, version));

  try {
    const httpServer = Bun.serve({
      hostname: LOOPBACK_HOST,
      port,
      routes: { "/mcp": (request) => respond(handler, request) },
      fetch: () => new Response("Not found", { status: 404 }),
    });
    return {
      url: `http://${LOOPBACK_HOST}:${port}/mcp`,
      async [Symbol.asyncDispose]() {
        await handler.close();
        await httpServer.stop(true);
      },
    };
  } catch (error) {
    throw new StartupError(
      dedent`
        couldn't serve MCP on ${LOOPBACK_HOST}:${port}; pick another port with --mcp-port
        ${errorMessage(error)}
      `,
      { cause: error },
    );
  }
}
