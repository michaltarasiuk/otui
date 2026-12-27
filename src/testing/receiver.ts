import type { DuckDBConnection } from "@duckdb/node-api";
import getPort from "get-port";

import { type Receiver, type ReceiverOptions, startReceiver } from "#receiver/receiver.ts";

import type { OtlpRequest } from "./fixtures/otlp.ts";

export const LOCALHOST = "127.0.0.1";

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

// Another process can take a free port before the receiver does, so try again with new ones.
async function startOnFreePorts(limits: ReceiverLimits, retries = MAX_RETRIES): Promise<Receiver> {
  try {
    return await startReceiver({
      host: LOCALHOST,
      httpPort: await getPort({ host: LOCALHOST }),
      grpcPort: await getPort({ host: LOCALHOST }),
      ...limits,
    });
  } catch (error) {
    if (retries === 0) {
      throw error;
    }
    return startOnFreePorts(limits, retries - 1);
  }
}

export async function startTestReceiver({
  retentionMs = 60 * 60 * 1000,
  memoryLimitBytes = 1024 * 1024 * 1024,
}: Partial<ReceiverLimits> = {}) {
  const receiver = await startOnFreePorts({ retentionMs, memoryLimitBytes });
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
