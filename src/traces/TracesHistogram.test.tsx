import { expect, test } from "bun:test";

import { type AppOptions, renderPage, type TestApp } from "#testing/app.tsx";
import { getDate, fakeClock } from "#testing/clock.ts";
import { STATUS_CODE, createTracesRequest } from "#testing/fixtures/otlp.ts";
import type { Frame } from "#testing/frame.ts";
import { toHex } from "#testing/styledFrame.ts";
import traceHistogram from "#traces/sql/traceHistogram.sql" with { type: "text" };
import { HISTOGRAM_COLUMN_WIDTH } from "#ui/histogram/TimeHistogram.tsx";
import { THEME } from "#ui/theme.ts";

const NOW_MS = 50_000;

const BAR = "█".repeat(HISTOGRAM_COLUMN_WIDTH);
const MINUTE_TICKS = "11:52 11:53 11:54 11:55 11:56 11:57 11:58 11:59 12:00";

const histogramTraces = createTracesRequest(
  { service: "service-a", spans: [{ name: "operation-a", start: getDate(0), end: getDate(120) }] },
  {
    service: "service-c",
    spans: [{ name: "operation-c", start: getDate(40_000), end: getDate(40_001) }],
  },
  {
    service: "service-b",
    spans: [
      {
        name: "operation-b",
        start: getDate(20_000),
        end: getDate(20_500),
        status: { code: STATUS_CODE.error },
      },
    ],
  },
);

const oldTrace = createTracesRequest({
  service: "service-a",
  spans: [{ name: "operation-d", start: getDate(-40 * 60_000), end: getDate(-40 * 60_000 + 10) }],
});

async function renderHistogram({ send = [], ...options }: AppOptions = {}) {
  fakeClock(getDate(NOW_MS));
  const app = await renderPage("traces", { ...options, send: [histogramTraces, ...send] });
  await app.waitForText("12:00:40.000");
  return app;
}

async function expectOneTrace(app: TestApp, row: string, range: string, totalCount = 3) {
  const frame = await app.waitForRows([row]);
  expect(frame.header).toBe(`${range} 1 of ${totalCount} traces`);
  return frame;
}

function getAxisLine(frame: Frame) {
  return frame.chart.at(-1);
}

async function getBarColors(app: TestApp) {
  const bars = (await app.captureStyles()).getLine("█");
  return bars.spans.filter((span) => span.text.includes("█")).map((span) => toHex(span.fg));
}

test("draws a histogram of traces over time above the list", async () => {
  const app = await renderHistogram();

  const frame = await app.waitForText("12:00");

  expect(frame.header).toBe("3 traces");
  expect(frame.chart).toEqual([
    "Traces over time • errors 10s per column",
    ...Array.from({ length: 4 }, () => `${BAR} ${BAR} ${BAR}`),
    MINUTE_TICKS,
  ]);
});

test("colors the histogram's errors apart from the other traces", async () => {
  const app = await renderHistogram();
  await app.waitForText("Traces over time");

  expect(await getBarColors(app)).toEqual([THEME.bar, THEME.textError, THEME.bar]);
});

test("narrows the histogram with the search and the errors filter", async () => {
  const app = await renderHistogram();

  await app.search("operation-a");
  let frame = await app.waitFor((frame) => !frame.text.includes("• errors"));
  expect(frame.chart).toEqual([
    "Traces over time 10s per column",
    ...Array.from({ length: 4 }, () => BAR),
    MINUTE_TICKS,
  ]);

  app.press("escape");
  await app.waitForText("• errors");
  app.press("s");
  frame = await app.waitForText("1 of 3 traces");
  expect(frame.chart).toEqual([
    "Traces over time • errors 10s per column",
    ...Array.from({ length: 4 }, () => BAR),
    MINUTE_TICKS,
  ]);
});

test("moves the selection over the histogram, latest bucket first", async () => {
  const app = await renderHistogram();

  app.press("right");
  await expectOneTrace(app, "operation-c", "12:00:40–12:00:50");

  app.press("left");
  await expectOneTrace(app, "operation-b", "12:00:20–12:00:30");

  app.press("left");
  await expectOneTrace(app, "operation-a", "12:00:00–12:00:10");

  app.press("right");
  await expectOneTrace(app, "operation-b", "12:00:20–12:00:30");
});

test("scrolls the histogram to keep the selection in view", async () => {
  const app = await renderHistogram({ send: [oldTrace] });

  let frame = await app.waitForText("‹ earlier");
  expect(frame.text).not.toContain("later ›");
  expect(getAxisLine(frame)).toBe(MINUTE_TICKS);

  for (const [arrow, row, range] of [
    ["right", "operation-c", "12:00:40–12:00:50"],
    ["left", "operation-b", "12:00:20–12:00:30"],
    ["left", "operation-a", "12:00:00–12:00:10"],
    ["left", "operation-d", "11:20:00–11:20:10"],
  ] as const) {
    app.press(arrow);
    frame = await expectOneTrace(app, row, range, 4);
  }

  expect(frame.text).toContain("later ›");
  expect(frame.text).not.toContain("‹ earlier");
  expect(getAxisLine(frame)).toContain("11:20");

  app.press("escape");
  frame = await app.waitFor((frame) => frame.tableRows.length === 4);
  expect(frame.text).toContain("‹ earlier");
  expect(frame.text).not.toContain("later ›");
});

test("highlights the selected bucket's column", async () => {
  const app = await renderHistogram();

  app.press("right");
  await app.waitForText("1 of 3 traces");

  const highlighted = (await app.captureStyles()).lines.filter(({ spans }) =>
    spans.some((span) => toHex(span.bg) === THEME.backgroundSelected),
  );
  expect(highlighted).toHaveLength(4 + 1);
});

test("clears the selected bucket with escape", async () => {
  const app = await renderHistogram();
  app.press("right");
  await app.waitForText("escape any time");

  app.press("escape");

  const frame = await app.waitFor((frame) => frame.tableRows.length === 3);
  expect(frame.header).toBe("3 traces");
});

test("keeps the selected bucket when the search leaves it without traces", async () => {
  const app = await renderHistogram();
  app.press("right");
  await app.waitForText("1 of 3 traces");

  await app.search("operation-a");

  const frame = await app.waitForText("No traces match");
  expect(frame.header).toBe("12:00:40–12:00:50 0 of 3 traces");
  expect(frame.hints).toStartWith("/operation-a ");
  expect(frame.text).toContain("Traces over time");
});

test("fits the histogram to the terminal after a resize", async () => {
  const app = await renderHistogram();
  await app.waitFor((frame) => getAxisLine(frame) === MINUTE_TICKS);

  app.resize(60, 30);
  const narrowFrame = await app.waitFor((frame) => getAxisLine(frame) !== MINUTE_TICKS);
  expect(getAxisLine(narrowFrame)).toBe("11:57 11:58 11:59 12:00");

  app.resize(120, 12);
  const shortFrame = await app.waitFor(
    (frame) => !frame.text.includes("Traces over time") && frame.tableRows.length === 3,
  );
  expect(shortFrame.tableRows).toHaveLength(3);
});

test("keeps a paused histogram when a short terminal grows back", async () => {
  const app = await renderHistogram();
  const before = await app.waitForText("Traces over time");
  app.press("p");
  await app.waitFor((frame) => frame.hints.includes("p resume"));

  app.resize(120, 12);
  await app.waitFor((frame) => !frame.text.includes("Traces over time"));
  await app.receiver.send(
    createTracesRequest({
      service: "service-a",
      spans: [{ name: "operation-d", start: getDate(30_000), end: getDate(30_001) }],
    }),
  );
  fakeClock(getDate(NOW_MS + 2_000));
  app.resize(120, 30);
  await app.waitForText("Traces over time");
  await app.waitForIdle();

  expect((await app.captureFrame()).chart).toEqual(before.chart);
});

test("lists traces when only the histogram fails, and retries it", async () => {
  const app = await renderHistogram({ failOnce: traceHistogram });

  let frame = await app.waitForText("Failed to load histogram");
  expect(frame.tableRows).toHaveLength(3);
  expect(frame.chart).toEqual([]);

  app.press("r");

  frame = await app.waitFor((frame) => frame.chart.length > 0);
  expect(frame.text).not.toContain("Failed to load histogram");
});

test("retries a histogram that failed to refresh, even while paused", async () => {
  const app = await renderHistogram();
  const failure = app.failRuns(traceHistogram);

  let frame = await app.waitForText("Failed to load histogram");
  expect(frame.tableRows).toHaveLength(3);

  app.press("p");
  await app.waitFor((frame) => frame.hints.includes("p resume"));
  failure.mockRestore();
  app.press("r");

  frame = await app.waitFor((frame) => frame.chart.length > 0);
  expect(frame.text).not.toContain("Failed to load histogram");
});

test("types r into the search instead of retrying the histogram", async () => {
  const app = await renderHistogram({ failOnce: traceHistogram });
  await app.waitForText("Failed to load histogram");

  await app.search("r");

  const frame = await app.waitForText("/r");
  expect(frame.text).toContain("Failed to load histogram");
});
