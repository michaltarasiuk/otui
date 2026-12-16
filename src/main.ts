import { startTui } from "#app/tui.tsx";
import { startMcpServer } from "#mcp/mcpServer.ts";
import { type Receiver, startReceiver } from "#receiver/receiver.ts";
import { StartupError } from "#utils/error.ts";
import { isDefined } from "#utils/isDefined.ts";
import { MINUTE_MS } from "#utils/time.ts";

import { HELP, type Options, OptionsError, parseOptions, VERSION } from "./options.ts";

const START_ERROR_EXIT_CODE = 1;
const USAGE_ERROR_EXIT_CODE = 2;

function prefixLines(message: string) {
  return message
    .split("\n")
    .map((line) => `otui: ${line}`)
    .join("\n");
}

function readCommand() {
  try {
    return parseOptions(Bun.argv.slice(2), process.env);
  } catch (error) {
    if (error instanceof OptionsError) {
      console.error(`${prefixLines(error.message)}\n\n${HELP}`);
      process.exit(USAGE_ERROR_EXIT_CODE);
    }
    throw error;
  }
}

async function receive(options: Options) {
  try {
    return await startReceiver({
      host: options.host,
      httpPort: options.httpPort,
      grpcPort: options.grpcPort,
      retentionMs: options.retentionMinutes * MINUTE_MS,
      memoryLimitBytes: options.memoryLimitMb * 1024 * 1024,
    });
  } catch (error) {
    if (error instanceof StartupError) {
      console.error(prefixLines(error.message));
      process.exit(START_ERROR_EXIT_CODE);
    }
    throw error;
  }
}

async function serveMcp(receiver: Receiver, port: number) {
  const connection = await receiver.connect();
  try {
    return startMcpServer({ connection, port, version: VERSION });
  } catch (error) {
    if (error instanceof StartupError) {
      console.error(prefixLines(error.message));
      await receiver[Symbol.asyncDispose]();
      process.exit(START_ERROR_EXIT_CODE);
    }
    throw error;
  }
}

function waitForStopSignal() {
  return new Promise<void>((resolve) => {
    process.once("SIGINT", () => resolve());
    process.once("SIGTERM", () => resolve());
  });
}

async function runHeadless(receiver: Receiver, mcpUrl: string | undefined) {
  console.log(
    `otui ${VERSION} is receiving OTLP/HTTP on ${receiver.httpUrl} and OTLP/gRPC on ${receiver.grpcUrl}\n` +
      `${isDefined(mcpUrl) ? `MCP: ${mcpUrl}` : "MCP is off; turn it on with --mcp"}\n` +
      "Press ctrl+c to stop.",
  );
  await waitForStopSignal();
}

async function runTui(receiver: Receiver, mcpUrl: string | undefined) {
  const tui = await startTui({
    connection: await receiver.connect(),
    httpUrl: receiver.httpUrl,
    grpcUrl: receiver.grpcUrl,
    mcpUrl,
    onClear: () => receiver.clear(),
  });
  await tui.closed;
}

async function run(options: Options) {
  await using receiver = await receive(options);
  await using mcp = options.mcp ? await serveMcp(receiver, options.mcpPort) : undefined;

  if (options.headless) {
    await runHeadless(receiver, mcp?.url);
  } else {
    await runTui(receiver, mcp?.url);
  }
}

const command = readCommand();

switch (command.kind) {
  case "help":
    console.log(HELP);
    break;
  case "version":
    console.log(VERSION);
    break;
  case "run":
    await run(command.options);
    break;
}
