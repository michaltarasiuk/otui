import { Command, InvalidArgumentError, Option } from "commander";
import { z } from "zod";

import pkg from "../package.json" with { type: "json" };

function check<T>(schema: z.ZodType<T>, message: string) {
  return (text: string) => {
    const result = schema.safeParse(text);
    if (!result.success) {
      throw new InvalidArgumentError(message);
    }
    return result.data;
  };
}

const host = check(z.union([z.ipv4(), z.hostname()]), "must be an IPv4 address or a hostname");
const port = check(
  z.coerce.number().int().min(1).max(65_535),
  "must be a whole number from 1 to 65535",
);
const positive = check(z.coerce.number().positive(), "must be a number above 0");
const flag = check(z.stringbool(), "must be true or false");

export interface Options {
  host: string;
  httpPort: number;
  grpcPort: number;
  retention: number;
  memoryLimit: number;
  mcp: boolean;
  mcpPort: number;
  headless: boolean;
}

export function program() {
  return new Command("otui")
    .description("A terminal app for viewing OpenTelemetry traces, metrics, and logs.")
    .version(pkg.version, "-v, --version")
    .addOption(
      new Option("--host <address>", "address OTLP listens on")
        .env("OTUI_HOST")
        .default("127.0.0.1")
        .argParser(host),
    )
    .addOption(
      new Option("--http-port <port>", "port for OTLP/HTTP")
        .env("OTUI_HTTP_PORT")
        .default(4318)
        .argParser(port),
    )
    .addOption(
      new Option("--grpc-port <port>", "port for OTLP/gRPC")
        .env("OTUI_GRPC_PORT")
        .default(4317)
        .argParser(port),
    )
    .addOption(
      new Option("--retention <minutes>", "how long telemetry is kept")
        .env("OTUI_RETENTION_MINUTES")
        .default(60)
        .argParser(positive),
    )
    .addOption(
      new Option("--memory-limit <MiB>", "memory for telemetry")
        .env("OTUI_MEMORY_LIMIT_MB")
        .default(1024)
        .argParser(positive),
    )
    .addOption(
      new Option("--mcp [enabled]", "serve MCP tools that read telemetry on 127.0.0.1")
        .env("OTUI_MCP")
        .default(false)
        .preset("true")
        .argParser(flag),
    )
    .addOption(
      new Option("--mcp-port <port>", "port for MCP")
        .env("OTUI_MCP_PORT")
        .default(4320)
        .argParser(port),
    )
    .addOption(
      new Option("--headless [enabled]", "run without the terminal UI")
        .env("OTUI_HEADLESS")
        .default(false)
        .preset("true")
        .argParser(flag),
    );
}
