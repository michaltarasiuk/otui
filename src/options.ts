import { Command, InvalidArgumentError, Option } from "commander";
import { z } from "zod";

import pkg from "../package.json" with { type: "json" };

function createParser<T>(schema: z.ZodType<T>) {
  return (text: string) => {
    const { success, data, error } = schema.safeParse(text);
    if (success) {
      return data;
    }
    throw new InvalidArgumentError(error.issues.map((issue) => issue.message).join("; "));
  };
}

const host = z.union([z.ipv4(), z.hostname()], "must be an IPv4 address or a hostname");
const port = z.coerce.number("must be a whole number from 1 to 65535").int().min(1).max(65_535);
const positive = z.coerce.number("must be a number above 0").positive();
const flag = z.stringbool("must be true or false");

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

export function createProgram() {
  return new Command("otui")
    .description("A terminal app for viewing OpenTelemetry traces, metrics, and logs.")
    .version(pkg.version, "-v, --version")
    .addOption(
      new Option("--host <address>", "address OTLP listens on")
        .env("OTUI_HOST")
        .default("127.0.0.1")
        .argParser(createParser(host)),
    )
    .addOption(
      new Option("--http-port <port>", "port for OTLP/HTTP")
        .env("OTUI_HTTP_PORT")
        .default(4318)
        .argParser(createParser(port)),
    )
    .addOption(
      new Option("--grpc-port <port>", "port for OTLP/gRPC")
        .env("OTUI_GRPC_PORT")
        .default(4317)
        .argParser(createParser(port)),
    )
    .addOption(
      new Option("--retention <minutes>", "how long telemetry is kept")
        .env("OTUI_RETENTION_MINUTES")
        .default(60)
        .argParser(createParser(positive)),
    )
    .addOption(
      new Option("--memory-limit <MiB>", "memory for telemetry")
        .env("OTUI_MEMORY_LIMIT_MB")
        .default(1024)
        .argParser(createParser(positive)),
    )
    .addOption(
      new Option("--mcp [enabled]", "serve MCP tools that read telemetry on 127.0.0.1")
        .env("OTUI_MCP")
        .default(false)
        .preset("true")
        .argParser(createParser(flag)),
    )
    .addOption(
      new Option("--mcp-port <port>", "port for MCP")
        .env("OTUI_MCP_PORT")
        .default(4320)
        .argParser(createParser(port)),
    )
    .addOption(
      new Option("--headless [enabled]", "run without the terminal UI")
        .env("OTUI_HEADLESS")
        .default(false)
        .preset("true")
        .argParser(createParser(flag)),
    );
}

export function parseOptions() {
  const cli = createProgram().parse();
  const options = cli.opts<Options>();
  if (options.httpPort === options.grpcPort) {
    cli.error("error: --grpc-port must differ from --http-port", { exitCode: 2 });
  }
  return options;
}
