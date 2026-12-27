import type { DuckDBConnection } from "@duckdb/node-api";

import { type Receiver, type ReceiverOptions, startReceiver } from "#receiver/receiver.ts";

import type { OtlpRequest } from "./fixtures/otlp.ts";
import { getRandomPort, LOCALHOST } from "./port.ts";

const MAX_RETRIES = 5;

function flush(connection: DuckDBConnection, uri: string) {
  return connection.run("SELECT * FROM otlp_flush($uri)", { uri });
}

async function post(httpUrl: string, { path, body }: OtlpRequest) {
  const response = await fetch(new URL(path, httpUrl), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`POST ${path} failed with ${response.status}: ${await response.text()}`);
  }
}

type ReceiverLimits = Pick<ReceiverOptions, "retentionMs" | "memoryLimitBytes">;

// The otlp extension can't pick a free port itself (it rejects port 0), so try another one.
async function startOnRandomPorts(
  limits: ReceiverLimits,
  retries = MAX_RETRIES,
): Promise<Receiver> {
  try {
    return await startReceiver({
      host: LOCALHOST,
      httpPort: getRandomPort(),
      grpcPort: getRandomPort(),
      ...limits,
    });
  } catch (error) {
    if (retries === 0) {
      throw error;
    }
    return startOnRandomPorts(limits, retries - 1);
  }
}

export async function startTestReceiver({
  retentionMs = 60 * 60 * 1000,
  memoryLimitBytes = 1024 * 1024 * 1024,
}: Partial<ReceiverLimits> = {}) {
  const receiver = await startOnRandomPorts({ retentionMs, memoryLimitBytes });
  const connection = await receiver.connect();
  const uri = `otlp:${new URL(receiver.httpUrl).host}`;

  async function send(...requests: OtlpRequest[]) {
    for (const request of requests) {
      await post(receiver.httpUrl, request);
    }
    await flush(connection, uri);
  }

  return {
    httpUrl: receiver.httpUrl,
    grpcUrl: receiver.grpcUrl,
    connect() {
      return receiver.connect();
    },
    run(...args: Parameters<DuckDBConnection["run"]>) {
      return connection.run(...args);
    },
    clear() {
      return receiver.clear();
    },
    send,
    [Symbol.asyncDispose]() {
      return receiver[Symbol.asyncDispose]();
    },
  };
}
export type TestReceiver = Awaited<ReturnType<typeof startTestReceiver>>;
