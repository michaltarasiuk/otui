import { type AppOptions, renderPage } from "#testing/app.tsx";
import { getDateAtSecond } from "#testing/clock.ts";

import { createMetricsRequest, TEMPORALITY } from "./otlp.ts";
import { failedChildSpanId, failedTraceId } from "./traces.ts";

export const DETAILS_SIZE = { width: 120, height: 45 };

function createCounterPoints(attributeValue: string, totals: number[]) {
  return totals.map((total, i) => ({
    attributes: { "attribute.a": attributeValue },
    start: getDateAtSecond(0),
    time: getDateAtSecond(10 * (i + 1)),
    value: total,
  }));
}

export const otlpMetrics = createMetricsRequest(
  {
    service: "service-a",
    scope: { name: "scope-a" },
    metrics: [
      {
        name: "metric.a",
        monotonic: true,
        temporality: TEMPORALITY.delta,
        sum: [
          { start: getDateAtSecond(0), time: getDateAtSecond(10), value: 3 },
          { start: getDateAtSecond(10), time: getDateAtSecond(20), value: 4 },
          { start: getDateAtSecond(20), time: getDateAtSecond(30), value: 5 },
        ],
      },
    ],
  },
  {
    service: "service-a",
    scope: { name: "scope-b", version: "1.0.0" },
    metrics: [
      {
        name: "metric.c.a",
        unit: "By",
        temporality: TEMPORALITY.cumulative,
        exponentialHistogram: [
          {
            start: getDateAtSecond(0),
            time: getDateAtSecond(10),
            count: 3,
            scale: 0,
            positive: { offset: 9, counts: [1, 2] },
          },
          {
            start: getDateAtSecond(0),
            time: getDateAtSecond(20),
            count: 6,
            scale: 0,
            positive: { offset: 9, counts: [2, 4] },
          },
        ],
      },
    ],
  },
  {
    service: "service-b",
    scope: { name: "scope-c", version: "1.0.0" },
    metrics: [
      {
        name: "metric.b",
        unit: "{request}",
        description: "description-a",
        monotonic: true,
        temporality: TEMPORALITY.cumulative,
        sum: [
          ...createCounterPoints("value-a", [100, 150, 250]),
          ...createCounterPoints("value-b", [20, 30, 50]),
        ],
      },
    ],
  },
  {
    service: "service-b",
    scope: { name: "scope-d" },
    metrics: [
      {
        name: "metric.c.b",
        unit: "s",
        temporality: TEMPORALITY.delta,
        histogram: [
          {
            start: getDateAtSecond(0),
            time: getDateAtSecond(10),
            count: 5,
            sum: 0.15,
            min: 0.005,
            max: 0.08,
            bounds: [0.01, 0.05, 0.1],
            counts: [1, 3, 1, 0],
            exemplars: [{ time: getDateAtSecond(9), value: 0.075 }],
          },
          {
            start: getDateAtSecond(10),
            time: getDateAtSecond(20),
            count: 5,
            sum: 0.4,
            min: 0.02,
            max: 0.15,
            bounds: [0.01, 0.05, 0.1],
            counts: [0, 2, 2, 1],
            exemplars: [
              {
                time: getDateAtSecond(19),
                value: 0.14,
                traceId: failedTraceId,
                spanId: failedChildSpanId,
              },
            ],
          },
        ],
      },
    ],
  },
  {
    service: "service-b",
    scope: { name: "scope-e", version: "1.0.0" },
    metrics: [
      {
        name: "metric.d",
        unit: "{thread}",
        monotonic: false,
        temporality: TEMPORALITY.cumulative,
        sum: [
          { start: getDateAtSecond(0), time: getDateAtSecond(10), value: 5 },
          { start: getDateAtSecond(0), time: getDateAtSecond(20), value: 3 },
          { start: getDateAtSecond(0), time: getDateAtSecond(30), value: 8 },
        ],
      },
    ],
  },
  {
    service: "service-c",
    scope: { name: "scope-f", version: "1.0.0" },
    metrics: [
      {
        name: "metric.e",
        unit: "By",
        gauge: [
          { time: getDateAtSecond(10), value: 1_048_576 },
          { time: getDateAtSecond(20), value: 2_097_152 },
          { time: getDateAtSecond(30), value: 1_572_864 },
        ],
      },
    ],
  },
);

export async function renderMetricList({ send = [], ...options }: AppOptions = {}) {
  const app = await renderPage("metrics", { ...options, send: [otlpMetrics, ...send] });
  await app.waitFor((frame) => frame.tableRows.length === 6);
  return app;
}

export async function openMetric(rowText: string, options?: AppOptions) {
  const app = await renderMetricList({ size: DETAILS_SIZE, ...options });
  await app.selectRow(rowText);
  app.press("return");
  await app.waitFor((frame) => frame.isOnDetails);
  return app;
}
