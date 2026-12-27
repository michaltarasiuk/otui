import { expect, test } from "bun:test";

import { createMetricsRequest, TEMPORALITY } from "#testing/fixtures/otlp.ts";
import { startTestReceiver, type TestReceiver } from "#testing/receiver.ts";
import { SECOND_MS } from "#utils/time.ts";

import { readSeries, readMetricsByName, readExemplars } from "./metricData.ts";

const START_MS = Date.now() - 60 * SECOND_MS;

function atSecond(seconds: number) {
  return new Date(START_MS + seconds * SECOND_MS);
}

async function readStats(receiver: TestReceiver, name: string, windowStartMs?: number) {
  const connection = await receiver.connect();
  const [metric] = await readMetricsByName(connection, name, undefined);
  const [series] = await readSeries(connection, metric!, windowStartMs);
  return series?.stats;
}

test("totals a cumulative counter across a reset as a delta counter totals the same increases", async () => {
  await using receiver = await startTestReceiver();
  await receiver.send(
    createMetricsRequest({
      service: "service-a",
      metrics: [
        {
          name: "metric.a",
          monotonic: true,
          temporality: TEMPORALITY.cumulative,
          sum: [
            { start: atSecond(0), time: atSecond(10), value: 10 },
            { start: atSecond(0), time: atSecond(20), value: 30 },
            { start: atSecond(25), time: atSecond(30), value: 5 },
            { start: atSecond(25), time: atSecond(40), value: 15 },
          ],
        },
        {
          name: "metric.b",
          monotonic: true,
          temporality: TEMPORALITY.delta,
          sum: [
            { start: atSecond(0), time: atSecond(10), value: 10 },
            { start: atSecond(10), time: atSecond(20), value: 20 },
            { start: atSecond(25), time: atSecond(30), value: 5 },
            { start: atSecond(30), time: atSecond(40), value: 10 },
          ],
        },
      ],
    }),
  );

  expect(await readStats(receiver, "metric.a")).toMatchObject({ value: 45 });
  expect(await readStats(receiver, "metric.b")).toMatchObject({ value: 45 });
});

test("counts a cumulative counter that falls without a new start time as a reset", async () => {
  await using receiver = await startTestReceiver();
  await receiver.send(
    createMetricsRequest({
      service: "service-a",
      metrics: [
        {
          name: "metric.a",
          monotonic: true,
          temporality: TEMPORALITY.cumulative,
          sum: [
            { start: atSecond(0), time: atSecond(10), value: 10 },
            { start: atSecond(0), time: atSecond(20), value: 4 },
          ],
        },
      ],
    }),
  );

  expect(await readStats(receiver, "metric.a")).toMatchObject({ value: 14 });
});

test("keeps an updowncounter's total as its last value", async () => {
  await using receiver = await startTestReceiver();
  await receiver.send(
    createMetricsRequest({
      service: "service-a",
      metrics: [
        {
          name: "metric.a",
          monotonic: false,
          temporality: TEMPORALITY.cumulative,
          sum: [
            { start: atSecond(0), time: atSecond(10), value: 10 },
            { start: atSecond(0), time: atSecond(20), value: 4 },
          ],
        },
      ],
    }),
  );

  expect(await readStats(receiver, "metric.a")).toMatchObject({ value: 4, min: 4, max: 10 });
});

test("counts a cumulative histogram across a reset as a delta histogram counts the same observations", async () => {
  await using receiver = await startTestReceiver();
  await receiver.send(
    createMetricsRequest({
      service: "service-a",
      metrics: [
        {
          name: "metric.a",
          temporality: TEMPORALITY.cumulative,
          histogram: [
            { start: atSecond(0), time: atSecond(10), count: 2, bounds: [10], counts: [1, 1] },
            { start: atSecond(0), time: atSecond(20), count: 5, bounds: [10], counts: [2, 3] },
            { start: atSecond(25), time: atSecond(30), count: 1, bounds: [10], counts: [1, 0] },
          ],
        },
        {
          name: "metric.b",
          temporality: TEMPORALITY.delta,
          histogram: [
            { start: atSecond(0), time: atSecond(10), count: 2, bounds: [10], counts: [1, 1] },
            { start: atSecond(10), time: atSecond(20), count: 3, bounds: [10], counts: [1, 2] },
            { start: atSecond(25), time: atSecond(30), count: 1, bounds: [10], counts: [1, 0] },
          ],
        },
      ],
    }),
  );

  const expected = {
    distribution: { count: 6, buckets: { kind: "explicit", bounds: [10], counts: [3, 3] } },
  };
  expect(await readStats(receiver, "metric.a")).toMatchObject(expected);
  expect(await readStats(receiver, "metric.b")).toMatchObject(expected);
});

test("counts a cumulative exponential histogram across a reset as a delta one counts the same observations", async () => {
  await using receiver = await startTestReceiver();
  await receiver.send(
    createMetricsRequest({
      service: "service-a",
      metrics: [
        {
          name: "metric.a",
          temporality: TEMPORALITY.cumulative,
          exponentialHistogram: [
            {
              start: atSecond(0),
              time: atSecond(10),
              count: 1,
              scale: 0,
              positive: { offset: 0, counts: [1] },
            },
            {
              start: atSecond(0),
              time: atSecond(20),
              count: 3,
              scale: 0,
              positive: { offset: 0, counts: [3] },
            },
            {
              start: atSecond(25),
              time: atSecond(30),
              count: 2,
              scale: 0,
              positive: { offset: 1, counts: [2] },
            },
          ],
        },
        {
          name: "metric.b",
          temporality: TEMPORALITY.delta,
          exponentialHistogram: [
            {
              start: atSecond(0),
              time: atSecond(10),
              count: 1,
              scale: 0,
              positive: { offset: 0, counts: [1] },
            },
            {
              start: atSecond(10),
              time: atSecond(20),
              count: 2,
              scale: 0,
              positive: { offset: 0, counts: [2] },
            },
            {
              start: atSecond(25),
              time: atSecond(30),
              count: 2,
              scale: 0,
              positive: { offset: 1, counts: [2] },
            },
          ],
        },
      ],
    }),
  );

  const expected = {
    distribution: {
      count: 5,
      buckets: {
        kind: "exponential",
        scale: 0,
        positive: new Map([
          [0, 3],
          [1, 2],
        ]),
      },
    },
  };
  expect(await readStats(receiver, "metric.a")).toMatchObject(expected);
  expect(await readStats(receiver, "metric.b")).toMatchObject(expected);
});

test("totals a counter's increases and a gauge's values within the window", async () => {
  await using receiver = await startTestReceiver();
  await receiver.send(
    createMetricsRequest({
      service: "service-a",
      metrics: [
        {
          name: "metric.a",
          monotonic: true,
          temporality: TEMPORALITY.cumulative,
          sum: [
            { start: atSecond(0), time: atSecond(10), value: 10 },
            { start: atSecond(0), time: atSecond(20), value: 30 },
            { start: atSecond(0), time: atSecond(30), value: 35 },
          ],
        },
        {
          name: "metric.b",
          monotonic: true,
          temporality: TEMPORALITY.delta,
          sum: [
            { start: atSecond(0), time: atSecond(10), value: 10 },
            { start: atSecond(10), time: atSecond(20), value: 20 },
            { start: atSecond(20), time: atSecond(30), value: 5 },
          ],
        },
        {
          name: "metric.c",
          gauge: [
            { time: atSecond(10), value: 1 },
            { time: atSecond(20), value: 7 },
            { time: atSecond(30), value: 3 },
          ],
        },
      ],
    }),
  );
  const windowStartMs = atSecond(15).getTime();

  expect(await readStats(receiver, "metric.a", windowStartMs)).toMatchObject({ value: 25 });
  expect(await readStats(receiver, "metric.b", windowStartMs)).toMatchObject({ value: 25 });
  expect(await readStats(receiver, "metric.c", windowStartMs)).toMatchObject({
    value: 3,
    min: 3,
    max: 7,
  });
});

test("keeps a counter's latest rate and lists its series when no point falls in the window", async () => {
  await using receiver = await startTestReceiver();
  await receiver.send(
    createMetricsRequest({
      service: "service-a",
      metrics: [
        {
          name: "metric.a",
          monotonic: true,
          temporality: TEMPORALITY.cumulative,
          sum: [
            { start: atSecond(0), time: atSecond(10), value: 10 },
            { start: atSecond(0), time: atSecond(20), value: 30 },
          ],
        },
      ],
    }),
  );

  const stats = await readStats(receiver, "metric.a", atSecond(25).getTime());

  expect(stats).toMatchObject({ value: 0 });
  expect(stats).toHaveProperty("latestPoints", [
    { start_time: atSecond(0).getTime(), time: atSecond(10).getTime(), value: 10 },
    { start_time: atSecond(0).getTime(), time: atSecond(20).getTime(), value: 30 },
  ]);
});

test("counts a histogram's observations within the window", async () => {
  await using receiver = await startTestReceiver();
  await receiver.send(
    createMetricsRequest({
      service: "service-a",
      metrics: [
        {
          name: "metric.a",
          temporality: TEMPORALITY.cumulative,
          histogram: [
            { start: atSecond(0), time: atSecond(10), count: 2, bounds: [10], counts: [1, 1] },
            { start: atSecond(0), time: atSecond(20), count: 5, bounds: [10], counts: [2, 3] },
            { start: atSecond(0), time: atSecond(30), count: 7, bounds: [10], counts: [3, 4] },
          ],
        },
        {
          name: "metric.b",
          temporality: TEMPORALITY.delta,
          histogram: [
            { start: atSecond(0), time: atSecond(10), count: 2, bounds: [10], counts: [1, 1] },
            { start: atSecond(10), time: atSecond(20), count: 3, bounds: [10], counts: [1, 2] },
            { start: atSecond(20), time: atSecond(30), count: 2, bounds: [10], counts: [1, 1] },
          ],
        },
      ],
    }),
  );
  const windowStartMs = atSecond(15).getTime();

  const expected = {
    distribution: { count: 5, buckets: { kind: "explicit", bounds: [10], counts: [2, 3] } },
  };
  expect(await readStats(receiver, "metric.a", windowStartMs)).toMatchObject(expected);
  expect(await readStats(receiver, "metric.b", windowStartMs)).toMatchObject(expected);
});

test("counts an exponential histogram's observations within the window", async () => {
  await using receiver = await startTestReceiver();
  await receiver.send(
    createMetricsRequest({
      service: "service-a",
      metrics: [
        {
          name: "metric.a",
          temporality: TEMPORALITY.cumulative,
          exponentialHistogram: [
            {
              start: atSecond(0),
              time: atSecond(10),
              count: 1,
              scale: 0,
              positive: { offset: 0, counts: [1] },
            },
            {
              start: atSecond(0),
              time: atSecond(20),
              count: 4,
              scale: 0,
              positive: { offset: 0, counts: [2, 2] },
            },
          ],
        },
      ],
    }),
  );

  expect(await readStats(receiver, "metric.a", atSecond(15).getTime())).toMatchObject({
    distribution: {
      count: 3,
      buckets: {
        kind: "exponential",
        positive: new Map([
          [0, 1],
          [1, 2],
        ]),
      },
    },
  });
});

test("leaves a histogram with no observations in the window empty", async () => {
  await using receiver = await startTestReceiver();
  await receiver.send(
    createMetricsRequest({
      service: "service-a",
      metrics: [
        {
          name: "metric.a",
          temporality: TEMPORALITY.delta,
          histogram: [
            { start: atSecond(0), time: atSecond(10), count: 2, bounds: [10], counts: [1, 1] },
          ],
        },
        {
          name: "metric.b",
          temporality: TEMPORALITY.delta,
          exponentialHistogram: [
            {
              start: atSecond(0),
              time: atSecond(10),
              count: 1,
              scale: 0,
              positive: { offset: 0, counts: [1] },
            },
          ],
        },
      ],
    }),
  );
  const windowStartMs = atSecond(25).getTime();

  expect(await readStats(receiver, "metric.a", windowStartMs)).toMatchObject({
    distribution: { count: 0 },
  });
  expect(await readStats(receiver, "metric.b", windowStartMs)).toMatchObject({
    distribution: { count: 0 },
  });
});

test("lists only the exemplars recorded within the window", async () => {
  await using receiver = await startTestReceiver();
  await receiver.send(
    createMetricsRequest({
      service: "service-a",
      metrics: [
        {
          name: "metric.a",
          gauge: [
            { time: atSecond(10), value: 1, exemplars: [{ time: atSecond(9), value: 1 }] },
            { time: atSecond(20), value: 2, exemplars: [{ time: atSecond(19), value: 2 }] },
          ],
        },
      ],
    }),
  );
  const connection = await receiver.connect();
  const [metric] = await readMetricsByName(connection, "metric.a", undefined);
  const [series] = await readSeries(connection, metric!);

  const exemplars = await readExemplars(
    connection,
    metric!,
    series!.series_id,
    atSecond(15).getTime(),
  );

  expect(exemplars.map((exemplar) => exemplar.value)).toEqual([2]);
});

test("gives each series the median time between its points", async () => {
  await using receiver = await startTestReceiver();
  await receiver.send(
    createMetricsRequest({
      service: "service-a",
      metrics: [
        {
          name: "metric.a",
          gauge: [
            { time: atSecond(10), value: 1 },
            { time: atSecond(20), value: 2 },
            { time: atSecond(30), value: 3 },
            { time: atSecond(60), value: 4 },
          ],
        },
        {
          name: "metric.b",
          temporality: TEMPORALITY.delta,
          histogram: [
            { start: atSecond(0), time: atSecond(10), count: 1, bounds: [10], counts: [1, 0] },
            { start: atSecond(10), time: atSecond(15), count: 1, bounds: [10], counts: [1, 0] },
          ],
        },
        {
          name: "metric.c",
          temporality: TEMPORALITY.delta,
          exponentialHistogram: [
            {
              start: atSecond(0),
              time: atSecond(10),
              count: 1,
              scale: 0,
              positive: { offset: 0, counts: [1] },
            },
          ],
        },
      ],
    }),
  );
  const connection = await receiver.connect();

  async function readGap(name: string) {
    const [metric] = await readMetricsByName(connection, name, undefined);
    const [series] = await readSeries(connection, metric!);
    return series?.gap_ms;
  }

  expect(await readGap("metric.a")).toBe(10 * SECOND_MS);
  expect(await readGap("metric.b")).toBe(5 * SECOND_MS);
  expect(await readGap("metric.c")).toBeNull();
});
