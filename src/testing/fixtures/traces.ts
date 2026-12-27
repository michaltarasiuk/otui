import { type AppOptions, renderPage } from "#testing/app.tsx";
import { getDate } from "#testing/clock.ts";

import { fakeSpanId, fakeTraceId, SPAN_KIND, STATUS_CODE, createTracesRequest } from "./otlp.ts";

export const nestedTraceId = fakeTraceId("1");
export const failedTraceId = fakeTraceId("2");
export const singleTraceId = fakeTraceId("3");
const missingRootTraceId = fakeTraceId("4");
export const missingParentId = fakeSpanId("5");
export const slowNestedTraceId = fakeTraceId("6");

export const nestedRootSpanId = fakeSpanId("1a");
export const nestedChildSpanId = fakeSpanId("1b");
export const failedRootSpanId = fakeSpanId("2a");
export const failedChildSpanId = fakeSpanId("2b");

export const ERROR_CAUSE = "error-a";
export const ERROR_MESSAGE = `error-b: ${ERROR_CAUSE}`;

export const otlpTraces = createTracesRequest(
  {
    service: "service-a",
    attributes: { "resource.a": "value-a" },
    scope: { name: "scope-a", version: "1.0.0" },
    spans: [
      {
        traceId: nestedTraceId,
        spanId: nestedRootSpanId,
        name: "operation-a",
        kind: SPAN_KIND.server,
        start: getDate(0),
        end: getDate(120),
        attributes: { "attribute.a": "value-a" },
      },
    ],
  },
  {
    service: "service-b",
    spans: [
      {
        traceId: nestedTraceId,
        spanId: nestedChildSpanId,
        parentSpanId: nestedRootSpanId,
        name: "operation-b",
        kind: SPAN_KIND.server,
        start: getDate(10),
        end: getDate(90),
        events: [
          { name: "event-a", time: getDate(8) },
          { name: "event-b", time: getDate(15), attributes: { "attribute.b": "value-b" } },
          { name: "event-c" },
        ],
      },
      {
        traceId: nestedTraceId,
        spanId: fakeSpanId("1c"),
        parentSpanId: nestedChildSpanId,
        name: "operation-c",
        kind: SPAN_KIND.client,
        start: getDate(20),
        end: getDate(80),
        attributes: { "db.system.name": "database-a" },
      },
    ],
  },
  {
    service: "service-c",
    spans: [
      {
        traceId: failedTraceId,
        spanId: failedRootSpanId,
        name: "operation-d",
        kind: SPAN_KIND.server,
        start: getDate(1000),
        end: getDate(1450),
        status: { code: STATUS_CODE.error, message: ERROR_MESSAGE },
        links: [
          { traceId: nestedTraceId, spanId: nestedRootSpanId, attributes: { "attribute.c": 4 } },
        ],
      },
    ],
  },
  {
    service: "service-d",
    spans: [
      {
        traceId: failedTraceId,
        spanId: failedChildSpanId,
        parentSpanId: failedRootSpanId,
        name: "operation-e",
        kind: SPAN_KIND.client,
        start: getDate(1100),
        end: getDate(1400),
        status: { code: STATUS_CODE.error, message: ERROR_CAUSE },
      },
    ],
  },
  {
    service: "service-e",
    spans: [
      {
        traceId: failedTraceId,
        spanId: fakeSpanId("2c"),
        parentSpanId: missingParentId,
        name: "operation-f",
        kind: SPAN_KIND.consumer,
        start: getDate(1460),
        end: getDate(1500),
      },
    ],
  },
  {
    service: "service-f",
    spans: [
      {
        traceId: singleTraceId,
        spanId: fakeSpanId("3a"),
        name: "operation-g",
        start: getDate(2000),
        end: getDate(2001),
      },
    ],
  },
  {
    service: "service-g",
    spans: [
      {
        traceId: missingRootTraceId,
        spanId: fakeSpanId("4b"),
        parentSpanId: fakeSpanId("4a"),
        name: "operation-h",
        start: getDate(3000),
        end: getDate(3100),
      },
    ],
  },
);

export async function renderTraceList({ send = [], ...options }: AppOptions = {}) {
  const app = await renderPage("traces", { ...options, send: [otlpTraces, ...send] });
  await app.waitFor((frame) => frame.tableRows.length === 3);
  return app;
}

export async function openTrace(rowText: string, options?: AppOptions) {
  const app = await renderTraceList(options);
  await app.selectRow(rowText);
  app.press("return");
  await app.waitFor((frame) => frame.isOnDetails);
  return app;
}

export const slowNestedTraces = createTracesRequest(
  {
    service: "service-a",
    spans: [
      {
        traceId: slowNestedTraceId,
        spanId: fakeSpanId("6a"),
        name: "operation-a",
        kind: SPAN_KIND.server,
        start: getDate(4000),
        end: getDate(4300),
      },
    ],
  },
  {
    service: "service-b",
    spans: [
      {
        traceId: slowNestedTraceId,
        spanId: fakeSpanId("6b"),
        parentSpanId: fakeSpanId("6a"),
        name: "operation-b",
        kind: SPAN_KIND.server,
        start: getDate(4010),
        end: getDate(4250),
      },
      {
        traceId: slowNestedTraceId,
        spanId: fakeSpanId("6c"),
        parentSpanId: fakeSpanId("6b"),
        name: "operation-c",
        kind: SPAN_KIND.client,
        start: getDate(4020),
        end: getDate(4080),
      },
      {
        traceId: slowNestedTraceId,
        spanId: fakeSpanId("6d"),
        parentSpanId: fakeSpanId("6b"),
        name: "operation-c",
        kind: SPAN_KIND.client,
        start: getDate(4100),
        end: getDate(4240),
      },
    ],
  },
);

export async function renderComparison({ send = [], ...options }: AppOptions = {}) {
  const app = await renderPage("traces", {
    ...options,
    send: [otlpTraces, slowNestedTraces, ...send],
  });
  await app.waitForRows([
    "operation-a 4 300.0ms",
    "operation-g",
    "operation-d",
    "operation-a 3 120.0ms",
  ]);
  await app.selectRow("operation-a 3 120.0ms");
  app.press("m");
  await app.waitFor((frame) => frame.header.includes("vs operation-a 120.0ms"));
  await app.selectRow("operation-a 4 300.0ms");
  app.press("v");
  await app.waitFor((frame) => frame.spanDiffRows.length > 0);
  return app;
}
