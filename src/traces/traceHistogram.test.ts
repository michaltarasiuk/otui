import { expect, test } from "bun:test";

import { getBucketStart, TIME_BUCKET_MS, TimeBucket } from "#telemetry/timeBuckets.ts";
import { createTracesRequest } from "#testing/fixtures/otlp.ts";
import { startTestReceiver } from "#testing/receiver.ts";
import traceHistogram from "#traces/sql/traceHistogram.sql" with { type: "text" };

const newestBucketMs = getBucketStart(Date.now());
const now = newestBucketMs + TIME_BUCKET_MS / 2;

function createTrace(index: number, startMs: number) {
  return {
    traceId: (index + 1).toString(16).padStart(32, "0"),
    spanId: (index + 1).toString(16).padStart(16, "0"),
    name: "operation-a",
    start: new Date(startMs),
    end: new Date(startMs + 5),
  };
}

async function loadHistogram(agesMs: number[]) {
  await using receiver = await startTestReceiver();
  await receiver.send(
    createTracesRequest({
      service: "service-a",
      spans: agesMs.map((ageMs, i) => createTrace(i, now - ageMs)),
    }),
  );
  const connection = await receiver.connect();
  const reader = await connection.runAndReadAll(traceHistogram, {
    pattern: "%",
    filters: "[]",
    serviceName: null,
    operationName: null,
    errorsOnly: false,
    bucketMs: TIME_BUCKET_MS,
    endMs: newestBucketMs + TIME_BUCKET_MS,
  });
  return TimeBucket.array().parse(reader.getRowObjectsJS());
}

function getTotalCount(buckets: TimeBucket[]) {
  return buckets.reduce((acc, bucket) => acc + bucket.count, 0);
}

test("keeps every trace, however far back it goes", async () => {
  const agesMs = Array.from({ length: 300 }, (_, i) => i * 60 * 1000);

  const buckets = await loadHistogram(agesMs);

  expect(getTotalCount(buckets)).toBe(300);
});

test("groups traces into buckets of a fixed width, oldest first", async () => {
  const agesMs = [1000, 2000, 16_000, 17_000, 18_000];

  const buckets = await loadHistogram(agesMs);

  expect(buckets.map((bucket) => bucket.count)).toEqual([3, 2]);
  expect(buckets.every((bucket) => bucket.from % TIME_BUCKET_MS === 0)).toBe(true);
  expect(buckets.map((bucket) => bucket.from)).toEqual(
    buckets.map((bucket) => bucket.from).sort((a, b) => a - b),
  );
});

test("leaves out traces dated after now", async () => {
  const agesMs = [300_000, 200_000, 100_000, 10_000, -25_000, -60 * 60 * 1000];

  const buckets = await loadHistogram(agesMs);

  expect(getTotalCount(buckets)).toBe(4);
  expect(Math.max(...buckets.map((bucket) => bucket.from))).toBeLessThanOrEqual(newestBucketMs);
});
