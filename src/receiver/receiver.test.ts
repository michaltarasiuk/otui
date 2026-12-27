import { expect, jest, test } from "bun:test";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";

import type { DuckDBConnection } from "@duckdb/node-api";
import getPort from "get-port";
import { z } from "zod";

import { fakeTimers } from "#testing/clock.ts";
import { hideConsoleErrors } from "#testing/console.ts";
import {
  createLogsRequest,
  createMetricsRequest,
  TEMPORALITY,
  createTracesRequest,
} from "#testing/fixtures/otlp.ts";
import { pollUntil } from "#testing/poll.ts";
import { LOCALHOST, startTestReceiver, type TestReceiver } from "#testing/receiver.ts";
import { UserError } from "#utils/error.ts";

import { CLEANUP_INTERVAL_MS, startReceiver } from "./receiver.ts";

const TABLES = [
  "otlp_traces",
  "otlp_logs",
  "otlp_metrics_gauge",
  "otlp_metrics_sum",
  "otlp_metrics_histogram",
  "otlp_metrics_exp_histogram",
];

const RETENTION_MS = 60 * 1000;

const MEMORY_LIMIT_BYTES = 8 * 1024 * 1024;
const LOG_BATCH_COUNT = 20;
const LOG_BATCH_SIZE = 5000;

async function sendTelemetry(receiver: TestReceiver, time: Date) {
  const end = new Date(time.getTime() + 1);
  await receiver.send(
    createTracesRequest({
      service: "service-a",
      spans: [{ name: "operation-a", start: time, end }],
    }),
  );
  await receiver.send(
    createLogsRequest({ service: "service-a", logs: [{ time, body: "message-a" }] }),
  );
  await receiver.send(
    createMetricsRequest({
      service: "service-a",
      metrics: [
        { name: "metric.a", gauge: [{ time, value: 4 }] },
        {
          name: "metric.b",
          sum: [{ start: time, time, value: 1 }],
          monotonic: true,
          temporality: TEMPORALITY.cumulative,
        },
        {
          name: "metric.c",
          histogram: [{ start: time, time, count: 1, bounds: [10], counts: [1, 0] }],
          temporality: TEMPORALITY.cumulative,
        },
        {
          name: "metric.d",
          exponentialHistogram: [
            { start: time, time, count: 1, scale: 0, positive: { offset: 0, counts: [1] } },
          ],
          temporality: TEMPORALITY.cumulative,
        },
      ],
    }),
  );
}

function createRandomBody() {
  const uuids = Array.from({ length: 4 }, () => crypto.randomUUID());
  return `message-a ${uuids.join(" ")}`;
}

async function sendLogBatches(receiver: TestReceiver) {
  const start = Date.now() - LOG_BATCH_COUNT * 1000;
  const times = Array.from(
    { length: LOG_BATCH_COUNT },
    (_, batch) => new Date(start + batch * 1000),
  );
  for (const time of times) {
    await receiver.send(
      createLogsRequest({
        service: "service-a",
        logs: Array.from({ length: LOG_BATCH_SIZE }, () => ({ time, body: createRandomBody() })),
      }),
    );
  }
  return times;
}

async function getLogCountAt(connection: DuckDBConnection, time: Date) {
  const reader = await connection.runAndReadAll(
    "SELECT count(*)::INTEGER FROM otlp_logs WHERE epoch_ms(time_unix_nano) = $timeMs",
    { timeMs: time.getTime() },
  );
  return z.number().parse(reader.value(0, 0));
}

async function getRowCounts(connection: DuckDBConnection) {
  const reader = await connection.runAndReadAll(
    TABLES.map(
      (table) => `SELECT '${table}' AS name, count(*)::INTEGER AS rows FROM ${table}`,
    ).join(" UNION ALL "),
  );
  return z
    .record(z.string(), z.number())
    .parse(Object.fromEntries(reader.getRowObjectsJS().map(({ name, rows }) => [name, rows])));
}

async function getTableMemoryBytes(connection: DuckDBConnection) {
  const reader = await connection.runAndReadAll(
    "SELECT memory_usage_bytes::INTEGER FROM duckdb_memory() WHERE tag = 'IN_MEMORY_TABLE'",
  );
  return z.number().parse(reader.value(0, 0));
}

async function getTempDirectory(connection: DuckDBConnection) {
  const reader = await connection.runAndReadAll("SELECT current_setting('temp_directory')");
  return z.string().parse(reader.value(0, 0));
}

function getRowsPerTable(rows: number) {
  return Object.fromEntries(TABLES.map((table) => [table, rows]));
}

function triggerCleanup() {
  jest.advanceTimersByTime(CLEANUP_INTERVAL_MS);
  jest.useRealTimers();
}

function cleanUpAndWaitFor(connection: DuckDBConnection, expected: Record<string, number>) {
  triggerCleanup();
  return pollUntil(
    () => getRowCounts(connection),
    (counts) => Bun.deepEquals(counts, expected),
  );
}

test("listens for OTLP/HTTP and OTLP/gRPC on the IPv4 loopback address", async () => {
  await using receiver = await startTestReceiver();

  expect(receiver.httpUrl).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
  expect(receiver.grpcUrl).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
});

test("stores every signal where its connections can query it", async () => {
  await using receiver = await startTestReceiver();
  const connection = await receiver.connect();

  await sendTelemetry(receiver, new Date());

  expect(await getRowCounts(connection)).toEqual(getRowsPerTable(1));
});

test("drops telemetry older than the retention period", async () => {
  fakeTimers();
  await using receiver = await startTestReceiver({ retentionMs: RETENTION_MS });
  const connection = await receiver.connect();

  await sendTelemetry(receiver, new Date(Date.now() - 2 * RETENTION_MS));
  await sendTelemetry(receiver, new Date());

  expect(await getRowCounts(connection)).toEqual(getRowsPerTable(2));

  expect(await cleanUpAndWaitFor(connection, getRowsPerTable(1))).toEqual(getRowsPerTable(1));
});

test("drops logs by their observed time when they have no time", async () => {
  fakeTimers();
  await using receiver = await startTestReceiver({ retentionMs: RETENTION_MS });
  const connection = await receiver.connect();

  await receiver.send(
    createLogsRequest({
      service: "service-a",
      logs: [
        { observedTime: new Date(Date.now() - 2 * RETENTION_MS), body: "message-a" },
        { observedTime: new Date(), body: "message-b" },
      ],
    }),
  );

  const expected = { ...getRowsPerTable(0), otlp_logs: 1 };
  expect(await cleanUpAndWaitFor(connection, expected)).toEqual(expected);
});

test("drops logs that have neither a time nor an observed time", async () => {
  fakeTimers();
  await using receiver = await startTestReceiver({ retentionMs: RETENTION_MS });
  const connection = await receiver.connect();

  await receiver.send(createLogsRequest({ service: "service-a", logs: [{ body: "message-a" }] }));

  expect(await cleanUpAndWaitFor(connection, getRowsPerTable(0))).toEqual(getRowsPerTable(0));
});

test("releases the memory of deleted telemetry", async () => {
  fakeTimers();
  await using receiver = await startTestReceiver({ retentionMs: RETENTION_MS });
  const connection = await receiver.connect();
  const expiredTime = new Date(Date.now() - 2 * RETENTION_MS);

  await receiver.send(
    createLogsRequest({
      service: "service-a",
      logs: Array.from({ length: 10_000 }, (_, i) => ({ time: expiredTime, body: `message-${i}` })),
    }),
  );

  expect(await getTableMemoryBytes(connection)).toBeGreaterThan(0);

  triggerCleanup();

  expect(
    await pollUntil(
      () => getTableMemoryBytes(connection),
      (bytes) => bytes === 0,
    ),
  ).toBe(0);
});

test("accepts telemetry beyond its memory limit", async () => {
  fakeTimers();
  await using receiver = await startTestReceiver({ memoryLimitBytes: MEMORY_LIMIT_BYTES });
  const connection = await receiver.connect();

  await sendLogBatches(receiver);

  expect(await getRowCounts(connection)).toEqual({
    ...getRowsPerTable(0),
    otlp_logs: LOG_BATCH_COUNT * LOG_BATCH_SIZE,
  });
});

test("drops the oldest telemetry when it gets close to the memory limit", async () => {
  fakeTimers();
  await using receiver = await startTestReceiver({ memoryLimitBytes: MEMORY_LIMIT_BYTES });
  const connection = await receiver.connect();

  const times = await sendLogBatches(receiver);
  const oldest = times.at(0)!;
  const newest = times.at(-1)!;

  triggerCleanup();

  expect(
    await pollUntil(
      () => getLogCountAt(connection, oldest),
      (count) => count === 0,
    ),
  ).toBe(0);
  expect(await getLogCountAt(connection, newest)).toBe(LOG_BATCH_SIZE);
});

test("spills to a temporary directory only while it needs one", async () => {
  fakeTimers();
  const receiver = await startTestReceiver({ memoryLimitBytes: MEMORY_LIMIT_BYTES });
  const directory = await getTempDirectory(await receiver.connect());

  expect(directory).toStartWith(tmpdir());
  expect(existsSync(directory)).toBe(false);

  await sendLogBatches(receiver);

  expect(existsSync(directory)).toBe(true);

  await receiver[Symbol.asyncDispose]();

  expect(existsSync(directory)).toBe(false);
});

test("reports a failed cleanup and keeps running", async () => {
  fakeTimers();
  const consoleError = hideConsoleErrors();
  await using receiver = await startTestReceiver({ retentionMs: RETENTION_MS });
  const connection = await receiver.connect();

  await connection.run("DROP TABLE otlp_traces");

  triggerCleanup();

  await pollUntil(
    () => consoleError.mock.calls.length,
    (callCount) => callCount > 0,
  );
  expect(consoleError).toHaveBeenCalledWith("Failed to clean up telemetry", expect.any(Error));
});

test("deletes all telemetry when cleared", async () => {
  await using receiver = await startTestReceiver();
  const connection = await receiver.connect();
  await sendTelemetry(receiver, new Date());

  await receiver.clear();

  expect(await getRowCounts(connection)).toEqual(getRowsPerTable(0));
});

test("closes its connections and stops listening when disposed", async () => {
  const receiver = await startTestReceiver();
  const connection = await receiver.connect();

  await receiver[Symbol.asyncDispose]();

  expect(connection.run("SELECT 1")).rejects.toThrow("connection disconnected");
  expect(fetch(receiver.httpUrl)).rejects.toMatchObject({ code: "ECONNREFUSED" });
  expect(fetch(receiver.grpcUrl)).rejects.toMatchObject({ code: "ECONNREFUSED" });
});

test("names the ports when it can't listen on them", async () => {
  await using receiver = await startTestReceiver();
  const { port: httpPort } = new URL(receiver.httpUrl);
  const { port: grpcPort } = new URL(receiver.grpcUrl);

  const error = await startReceiver({
    host: LOCALHOST,
    httpPort: Number(httpPort),
    grpcPort: Number(grpcPort),
    retentionMs: RETENTION_MS,
    memoryLimitBytes: MEMORY_LIMIT_BYTES,
  }).catch((error: unknown) => error);

  expect(error).toBeInstanceOf(UserError);
  expect(error).toHaveProperty(
    "message",
    expect.stringContaining(
      `couldn't listen on ${LOCALHOST}:${httpPort} and ${LOCALHOST}:${grpcPort}`,
    ),
  );
});

test("suggests other ports when only the HTTP port is taken", async () => {
  using server = Bun.serve({
    hostname: LOCALHOST,
    port: 0,
    fetch() {
      return new Response();
    },
  });

  const error = await startReceiver({
    host: LOCALHOST,
    httpPort: server.port!,
    grpcPort: await getPort({ host: LOCALHOST }),
    retentionMs: RETENTION_MS,
    memoryLimitBytes: MEMORY_LIMIT_BYTES,
  }).catch((error: unknown) => error);

  expect(error).toBeInstanceOf(UserError);
  expect(error).toHaveProperty("message", expect.stringContaining("--http-port"));
});

test("reports the ports only when another receiver is using them", async () => {
  const httpPort = await getPort({ host: LOCALHOST });
  const grpcPort = await getPort({ host: LOCALHOST });

  const error = await startReceiver({
    host: LOCALHOST,
    httpPort,
    grpcPort,
    retentionMs: RETENTION_MS,
    memoryLimitBytes: 1024 * 1024,
  }).catch((error: unknown) => error);

  expect(error).toBeInstanceOf(UserError);
  expect(error).toHaveProperty(
    "message",
    expect.stringContaining(
      `couldn't start the OTLP receiver on ${LOCALHOST}:${httpPort} and ${LOCALHOST}:${grpcPort}\n`,
    ),
  );
  expect(error).toHaveProperty("message", expect.not.stringContaining("--http-port"));
});
