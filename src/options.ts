import { parseArgs } from "node:util";

import dedent from "dedent";
import { z } from "zod";

import { errorMessage } from "#utils/error.ts";
import { LOOPBACK_HOST } from "#utils/loopback.ts";

import packageJson from "../package.json" with { type: "json" };

function port(name: string) {
  const error = `${name} must be a whole number from 1 to 65535`;
  return z.coerce.number({ error }).int({ error }).min(1, { error }).max(65_535, { error });
}

function positiveNumber(name: string) {
  const error = `${name} must be a number above 0`;
  return z.coerce.number({ error }).positive({ error });
}

function host(name: string) {
  return z.union([z.ipv4(), z.hostname()], {
    error: `${name} must be an IPv4 address or a hostname`,
  });
}

function flag(name: string) {
  return z.union([z.boolean(), z.stringbool()], { error: `${name} must be true or false` });
}

const Options = z
  .object({
    host: host("--host (OTUI_HOST)").default(LOOPBACK_HOST),
    httpPort: port("--http-port (OTUI_HTTP_PORT)").default(4318),
    grpcPort: port("--grpc-port (OTUI_GRPC_PORT)").default(4317),
    retentionMinutes: positiveNumber("--retention (OTUI_RETENTION_MINUTES)").default(60),
    memoryLimitMb: positiveNumber("--memory-limit (OTUI_MEMORY_LIMIT_MB)").default(1024),
    mcp: flag("--mcp (OTUI_MCP)").default(false),
    mcpPort: port("--mcp-port (OTUI_MCP_PORT)").default(4320),
    headless: flag("--headless (OTUI_HEADLESS)").default(false),
  })
  .refine((options) => options.httpPort !== options.grpcPort, {
    error: "--grpc-port (OTUI_GRPC_PORT) must differ from --http-port (OTUI_HTTP_PORT)",
  });
export type Options = z.infer<typeof Options>;

export const VERSION = packageJson.version;

export const HELP = dedent`
  Usage: otui [options]

  A terminal app for viewing OpenTelemetry traces, metrics, and logs.

  Options:
    --host <address>        Address OTLP listens on (default ${LOOPBACK_HOST}, env OTUI_HOST)
    --http-port <port>      Port for OTLP/HTTP (default 4318, env OTUI_HTTP_PORT)
    --grpc-port <port>      Port for OTLP/gRPC (default 4317, env OTUI_GRPC_PORT)
    --retention <minutes>   How long telemetry is kept (default 60, env OTUI_RETENTION_MINUTES)
    --memory-limit <MiB>    Memory for telemetry (default 1024, env OTUI_MEMORY_LIMIT_MB)
    --mcp                   Serve MCP tools that read telemetry on ${LOOPBACK_HOST} (env OTUI_MCP)
    --mcp-port <port>       Port for MCP (default 4320, env OTUI_MCP_PORT)
    --headless              Run without the terminal UI (env OTUI_HEADLESS)
    -h, --help              Show this help
    -v, --version           Show the version
`;

export class OptionsError extends Error {}

type Command = { kind: "help" } | { kind: "version" } | { kind: "run"; options: Options };

function readArgs(args: string[]) {
  try {
    return parseArgs({
      args,
      options: {
        host: { type: "string" },
        "http-port": { type: "string" },
        "grpc-port": { type: "string" },
        retention: { type: "string" },
        "memory-limit": { type: "string" },
        mcp: { type: "boolean" },
        "mcp-port": { type: "string" },
        headless: { type: "boolean" },
        help: { type: "boolean", short: "h" },
        version: { type: "boolean", short: "v" },
      },
    }).values;
  } catch (error) {
    throw new OptionsError(errorMessage(error));
  }
}

export function parseOptions(args: string[], env: Record<string, string | undefined>): Command {
  const values = readArgs(args);

  if (values.help === true) {
    return { kind: "help" };
  }
  if (values.version === true) {
    return { kind: "version" };
  }

  const options = Options.safeParse({
    host: values.host ?? env["OTUI_HOST"],
    httpPort: values["http-port"] ?? env["OTUI_HTTP_PORT"],
    grpcPort: values["grpc-port"] ?? env["OTUI_GRPC_PORT"],
    retentionMinutes: values.retention ?? env["OTUI_RETENTION_MINUTES"],
    memoryLimitMb: values["memory-limit"] ?? env["OTUI_MEMORY_LIMIT_MB"],
    mcp: values.mcp ?? env["OTUI_MCP"],
    mcpPort: values["mcp-port"] ?? env["OTUI_MCP_PORT"],
    headless: values.headless ?? env["OTUI_HEADLESS"],
  });
  if (!options.success) {
    throw new OptionsError(options.error.issues.map((issue) => issue.message).join("\n"));
  }
  return { kind: "run", options: options.data };
}
