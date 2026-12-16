import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  DuckDBConnection,
  DuckDBInstance,
  type DuckDBResultReader,
  type DuckDBValue,
} from "@duckdb/node-api";
import { z } from "zod";

import { installMacros } from "#telemetry/macros.ts";
import { errorMessage, StartupError } from "#utils/error.ts";
import { isDefined } from "#utils/isDefined.ts";
import { SECOND_MS } from "#utils/time.ts";

const OtlpServeRows = z.tuple([
  z.object({ transport: z.literal("http"), listen_url: z.url() }),
  z.object({ transport: z.literal("grpc"), listen_url: z.url() }),
]);

const TABLE_TIME_COLUMNS = {
  otlp_traces: "start_time_unix_nano",
  otlp_logs: "coalesce(time_unix_nano, observed_time_unix_nano, 'epoch'::TIMESTAMP)",
  otlp_metrics_gauge: "time_unix_nano",
  otlp_metrics_sum: "time_unix_nano",
  otlp_metrics_histogram: "time_unix_nano",
  otlp_metrics_exp_histogram: "time_unix_nano",
};

export const PRUNE_INTERVAL_MS = 5 * SECOND_MS;

const TRIM_WHEN_MEMORY_ABOVE = 0.8;
const TRIM_MEMORY_DOWN_TO = 0.6;

const addressInUseRe = /address (already )?in use/i;

async function loadOtlpExtension(connection: DuckDBConnection) {
  try {
    await connection.run("INSTALL otlp FROM community");
    await connection.run("LOAD otlp");
  } catch (error) {
    throw new StartupError(
      "couldn't install DuckDB's otlp extension; " +
        "the first run downloads it, so it needs network access once\n" +
        errorMessage(error),
      { cause: error },
    );
  }
}

interface ServeOptions {
  host: string;
  httpPort: number;
  grpcPort: number;
}

async function serveOtlp(connection: DuckDBConnection, { host, httpPort, grpcPort }: ServeOptions) {
  let reader: DuckDBResultReader;
  try {
    reader = await connection.runAndReadAll(
      `SELECT transport, listen_url FROM otlp_serve(
        [$httpUri, $grpcUri],
        transport := ['http', 'grpc'],
        disable_auth := true,
        allow_other_hostname := true,
        seal_max_age_ms := $sealMaxAgeMs,
        max_buffered_bytes := $maxBufferedBytes
      )`,
      {
        httpUri: `otlp:${host}:${httpPort}`,
        grpcUri: `otlp:${host}:${grpcPort}`,
        sealMaxAgeMs: 500,
        maxBufferedBytes: 32 * 1024 * 1024,
      },
    );
  } catch (error) {
    const reason = errorMessage(error);
    const ports = `${host}:${httpPort} and ${host}:${grpcPort}`;
    const message = addressInUseRe.test(reason)
      ? `couldn't listen on ${ports}; another OTLP receiver may be using them, so pick other ports with --http-port and --grpc-port`
      : `couldn't start the OTLP receiver on ${ports}`;
    throw new StartupError(`${message}\n${reason}`, { cause: error });
  }
  const [http, grpc] = OtlpServeRows.parse(reader.getRowObjectsJS());
  return { httpUrl: http.listen_url, grpcUrl: grpc.listen_url };
}

async function startOtlp(connection: DuckDBConnection, options: ServeOptions) {
  await loadOtlpExtension(connection);
  await installMacros(connection);
  return serveOtlp(connection, options);
}

async function freeMemory(connection: DuckDBConnection) {
  await connection.run("CHECKPOINT");
}

async function deleteOldTelemetry(connection: DuckDBConnection, cutoff: DuckDBValue) {
  for (const [table, timeColumn] of Object.entries(TABLE_TIME_COLUMNS)) {
    await connection.run(`DELETE FROM ${table} WHERE ${timeColumn} <= $cutoff`, { cutoff });
  }
  await freeMemory(connection);
}

async function deleteAllTelemetry(connection: DuckDBConnection) {
  for (const table of Object.keys(TABLE_TIME_COLUMNS)) {
    await connection.run(`DELETE FROM ${table}`);
  }
  await freeMemory(connection);
}

async function retentionCutoff(connection: DuckDBConnection, retentionMs: number) {
  const reader = await connection.runAndReadAll(
    "SELECT (now() AT TIME ZONE 'UTC') - to_milliseconds($retentionMs)",
    { retentionMs },
  );
  return reader.value(0, 0);
}

async function storedBytes(connection: DuckDBConnection) {
  const reader = await connection.runAndReadAll(
    "SELECT sum(memory_usage_bytes + temporary_storage_bytes)::FLOAT FROM duckdb_memory()",
  );
  return z.number().parse(reader.value(0, 0));
}

async function oldestTelemetryCutoff(connection: DuckDBConnection, share: number) {
  const times = Object.entries(TABLE_TIME_COLUMNS)
    .map(([table, timeColumn]) => `SELECT ${timeColumn} AS time FROM ${table}`)
    .join(" UNION ALL ");
  const reader = await connection.runAndReadAll(
    `SELECT approx_quantile(time, $share::FLOAT) FROM (${times})`,
    { share },
  );
  return reader.value(0, 0);
}

async function trimOldestTelemetry(connection: DuckDBConnection, memoryLimitBytes: number) {
  const bytes = await storedBytes(connection);
  if (bytes <= TRIM_WHEN_MEMORY_ABOVE * memoryLimitBytes) {
    return;
  }

  const targetBytes = TRIM_MEMORY_DOWN_TO * memoryLimitBytes;
  await deleteOldTelemetry(
    connection,
    await oldestTelemetryCutoff(connection, 1 - targetBytes / bytes),
  );
}

interface PruneLimits {
  retentionMs: number;
  memoryLimitBytes: number;
}

async function pruneTelemetry(
  connection: DuckDBConnection,
  { retentionMs, memoryLimitBytes }: PruneLimits,
) {
  try {
    await deleteOldTelemetry(connection, await retentionCutoff(connection, retentionMs));
    await trimOldestTelemetry(connection, memoryLimitBytes);
  } catch (error) {
    console.error("Failed to prune telemetry", error);
  }
}

interface ReceiverOptions extends ServeOptions, PruneLimits {}

export async function startReceiver({
  retentionMs,
  memoryLimitBytes,
  ...serveOptions
}: ReceiverOptions) {
  const instance = await DuckDBInstance.create(":memory:", {
    memory_limit: `${memoryLimitBytes}B`,
    temp_directory: join(tmpdir(), `otui-${crypto.randomUUID()}`),
  });
  const receiverConnection = await instance.connect();

  let httpUrl: string;
  let grpcUrl: string;
  try {
    ({ httpUrl, grpcUrl } = await startOtlp(receiverConnection, serveOptions));
  } catch (error) {
    receiverConnection.closeSync();
    instance.closeSync();
    throw error;
  }

  const connections = new Set<DuckDBConnection>();

  async function connect() {
    const connection = await instance.connect();
    connections.add(connection);
    return connection;
  }

  let deleting: Promise<void> | undefined;

  function startDeleting(task: () => Promise<void>) {
    deleting = task().finally(() => {
      deleting = undefined;
    });
    return deleting;
  }

  async function finishDeleting() {
    while (isDefined(deleting)) {
      await Promise.allSettled([deleting]);
    }
  }

  const pruneIntervalId = setInterval(() => {
    if (!isDefined(deleting)) {
      void startDeleting(() =>
        pruneTelemetry(receiverConnection, { retentionMs, memoryLimitBytes }),
      );
    }
  }, PRUNE_INTERVAL_MS);
  pruneIntervalId.unref();

  async function clear() {
    await finishDeleting();
    await startDeleting(() => deleteAllTelemetry(receiverConnection));
  }

  async function close() {
    clearInterval(pruneIntervalId);
    await finishDeleting();

    await receiverConnection.run("SELECT * FROM otlp_stop()");

    for (const connection of connections) {
      connection.closeSync();
    }
    receiverConnection.closeSync();
    instance.closeSync();
  }

  return { httpUrl, grpcUrl, connect, clear, [Symbol.asyncDispose]: close };
}

export type Receiver = Awaited<ReturnType<typeof startReceiver>>;
