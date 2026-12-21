import { startTui } from "#app/tui.tsx";
import { startMcpServer } from "#mcp/mcpServer.ts";
import { startReceiver } from "#receiver/receiver.ts";
import { StartupError } from "#utils/error.ts";
import { isDefined } from "#utils/isDefined.ts";
import { MINUTE_MS } from "#utils/time.ts";

import pkg from "../package.json" with { type: "json" };
import { type Options, program } from "./options.ts";

async function run(options: Options) {
  await using receiver = await startReceiver({
    host: options.host,
    httpPort: options.httpPort,
    grpcPort: options.grpcPort,
    retentionMs: options.retention * MINUTE_MS,
    memoryLimitBytes: options.memoryLimit * 1024 * 1024,
  });
  await using mcp = options.mcp
    ? startMcpServer({
        connection: await receiver.connect(),
        port: options.mcpPort,
        version: pkg.version,
      })
    : undefined;

  if (options.headless) {
    console.log(
      `otui ${pkg.version} is receiving OTLP/HTTP on ${receiver.httpUrl} and OTLP/gRPC on ${receiver.grpcUrl}`,
    );
    console.log(isDefined(mcp) ? `MCP: ${mcp.url}` : "MCP is off; turn it on with --mcp");
    console.log("Press ctrl+c to stop.");
    await new Promise((resolve) => {
      process.once("SIGINT", resolve);
      process.once("SIGTERM", resolve);
    });
    return;
  }

  const tui = await startTui({
    connection: await receiver.connect(),
    httpUrl: receiver.httpUrl,
    grpcUrl: receiver.grpcUrl,
    mcpUrl: mcp?.url,
    onClear: receiver.clear,
  });
  await tui.closed;
}

const cli = program().parse();
const options = cli.opts<Options>();
if (options.httpPort === options.grpcPort) {
  cli.error("error: --grpc-port must differ from --http-port", { exitCode: 2 });
}

try {
  await run(options);
} catch (error) {
  if (!(error instanceof StartupError)) {
    throw error;
  }
  for (const line of error.message.split("\n")) {
    console.error(`otui: ${line}`);
  }
  process.exitCode = 1;
}
