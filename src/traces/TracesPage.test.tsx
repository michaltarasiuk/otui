import { expect, test } from "bun:test";

import { renderFailedPage, renderPage, type TestApp } from "#testing/app.tsx";
import { getDate, getDateAtSecond, fakeClock } from "#testing/clock.ts";
import { createTracesRequest } from "#testing/fixtures/otlp.ts";
import { otlpTraces, renderTraceList, singleTraceId } from "#testing/fixtures/traces.ts";
import traceList from "#traces/sql/traceList.sql" with { type: "text" };
import { getServiceColor, THEME } from "#ui/theme.ts";

test("lists traces whose root span arrived, newest first, with span and error counts", async () => {
  const app = await renderPage("traces", { send: [otlpTraces] });

  const frame = await app.waitFor((frame) => frame.tableRows.length === 3);

  expect(frame.lines).toContain("3 traces");
  expect(frame.lines).toContain("Time ▾ Service Name Spans Errors Duration");
  expect(frame.tableRows).toEqual([
    "12:00:02.000 • service-f operation-g 1 1.0ms",
    "12:00:01.000 • service-c operation-d 3 2 500.0ms",
    "12:00:00.000 • service-a operation-a 3 120.0ms",
  ]);
});

test("searches trace names, services, and IDs", async () => {
  const app = await renderTraceList();

  await app.search("service-b");
  let frame = await app.waitForText("1 of 3 traces");
  await app.waitForRows(["operation-a"]);

  app.press("return");
  frame = await app.waitFor((frame) => frame.isOnList);
  expect(frame.header).toBe("1 of 3 traces");
  expect(frame.hints).toStartWith("/service-b / search escape clear");

  app.press("escape");
  frame = await app.waitFor((frame) => frame.tableRows.length === 3);
  expect(frame.header).toBe("3 traces");

  await app.search(singleTraceId.slice(0, 8));
  frame = await app.waitForText("1 of 3 traces");
  await app.waitForRows(["operation-g"]);
});

test("filters traces by a span or resource attribute", async () => {
  const app = await renderTraceList();

  await app.search("db.system.name=database-a");
  let frame = await app.waitForText("1 of 3 traces");
  await app.waitForRows(["operation-a"]);

  await app.type(" resource.a=value-b");
  frame = await app.waitForText("No traces match");
  expect(frame.text).toContain("0 of 3 traces");
});

test("matches search text literally", async () => {
  const app = await renderTraceList();

  await app.search("_");

  const frame = await app.waitForText("No traces match");
  expect(frame.text).toContain("0 of 3 traces");
});

test("shows only traces with errors", async () => {
  const app = await renderTraceList();

  app.press("s");
  let frame = await app.waitForText("1 of 3 traces");
  expect(frame.header).toBe("errors only 1 of 3 traces");
  await app.waitForRows(["operation-d"]);

  app.press("s");
  frame = await app.waitFor((frame) => frame.tableRows.length === 3);
  expect(frame.text).not.toContain("errors only");
});

test("sorts by span count, error count, duration, and time", async () => {
  const app = await renderTraceList();

  async function pressSortKey(header: string, rows: string[]) {
    app.press("o");
    const frame = await app.waitForRows(rows);
    expect(frame.lines).toContain(header);
  }

  await pressSortKey("Time Service Name ▾ Spans Errors Duration", [
    "operation-d",
    "operation-a",
    "operation-g",
  ]);
  await pressSortKey("Time Service Name Spans ▾ Errors Duration", [
    "operation-d",
    "operation-g",
    "operation-a",
  ]);
  await pressSortKey("Time Service Name Spans Errors ▾ Duration", [
    "operation-d",
    "operation-a",
    "operation-g",
  ]);
  await pressSortKey("Time ▾ Service Name Spans Errors Duration", [
    "operation-g",
    "operation-d",
    "operation-a",
  ]);

  app.press("shift+o");
  const frame = await app.waitForRows(["operation-a", "operation-d", "operation-g"]);
  expect(frame.lines).toContain("Time ▴ Service Name Spans Errors Duration");
});

test("jumps to the next trace with errors in either direction", async () => {
  const app = await renderTraceList();
  await app.waitForSelection("operation-g");

  app.press("e");
  await app.waitForSelection("operation-d");

  app.press("home");
  await app.waitForSelection("operation-g");
  app.press("shift+e");
  await app.waitForSelection("operation-d");
});

test("keeps the search and sort when switching tabs", async () => {
  const app = await renderTraceList();
  app.press("o");
  await app.waitForText("▾ Spans");
  await app.search("service-b");
  app.press("return");
  await app.waitFor((frame) => frame.isOnList);

  app.press("shift+tab");
  await app.waitFor((frame) => frame.text.includes("tab next region") && !frame.isOnList);
  app.press("right");
  await app.waitForPage("metrics");
  app.press("left");

  const frame = await app.waitFor((frame) => frame.tableRows.length === 1);
  expect(frame.header).toBe("1 of 3 traces");
  expect(frame.hints).toStartWith("/service-b ");
  expect(frame.lines).toContain("Time Service Name ▾ Spans Errors Duration");
  await app.waitForRows(["operation-a"]);
});

test("keeps the search and sort after coming back from a trace", async () => {
  const app = await renderTraceList();
  app.press("o");
  await app.waitForText("▾ Spans");
  await app.search("service-b");
  app.press("return");
  await app.waitForRows(["operation-a"]);

  app.press("return");
  await app.waitFor((frame) => frame.isOnDetails);
  app.press("escape");

  const frame = await app.waitFor((frame) => frame.isOnList && frame.tableRows.length === 1);
  expect(frame.header).toBe("1 of 3 traces");
  expect(frame.hints).toStartWith("/service-b ");
  expect(frame.lines).toContain("Time Service Name ▾ Spans Errors Duration");
});

test("shows an error when traces cannot be loaded and retries", async () => {
  const app = await renderFailedPage("traces", { send: [otlpTraces], failOnce: traceList });
  await app.waitForText("Failed to load traces");
  app.press("r");

  await app.waitFor((frame) => frame.tableRows.length > 0);
});

test("retries traces after another page has loaded", async () => {
  const app = await renderFailedPage("traces", { send: [otlpTraces], failOnce: traceList });
  app.press("tab");
  await app.waitFor((frame) => !frame.hints.includes("r retry"));
  app.press("right");
  await app.waitForPage("metrics");
  app.press("left");
  await app.waitForText("Failed to load traces");
  app.press("tab");
  await app.waitFor((frame) => frame.hints.includes("r retry"));

  app.press("r");

  await app.waitFor((frame) => frame.tableRows.length > 0);
});

test("copies the selected trace's ID", async () => {
  const app = await renderTraceList();

  app.press("y");

  await app.waitFor((frame) => frame.hints.includes("y copied"));
  expect(app.copied).toEqual([singleTraceId]);
});

test("pauses and resumes live updates", async () => {
  const app = await renderTraceList();

  app.press("p");
  const frame = await app.waitFor((frame) => frame.hints.includes("p resume"));
  expect(frame.tabBar).toContain("paused · ");

  await app.receiver.send(
    createTracesRequest({
      service: "service-a",
      spans: [{ name: "operation-a", start: getDate(3000), end: getDate(3001) }],
    }),
  );
  app.press("p");

  const resumed = await app.waitFor((frame) => frame.header === "4 traces");
  expect(resumed.tabBar).not.toContain("paused · ");
  expect(resumed.hints).toContain("p pause");
});

test("keeps the paused rows after a search is cleared", async () => {
  const clock = fakeClock(getDateAtSecond(10));
  const app = await renderTraceList();
  app.press("p");
  await app.waitFor((frame) => frame.hints.includes("p resume"));
  clock.set(getDateAtSecond(70));

  await app.receiver.send(
    createTracesRequest({
      service: "service-a",
      spans: [{ name: "operation-z", start: getDate(3000), end: getDate(3001) }],
    }),
  );
  await app.search("operation-z");
  await app.waitForText("1 of 4 traces");
  app.press("return");
  await app.waitFor((frame) => frame.isOnList);
  app.press("escape");
  await app.waitFor((frame) => !frame.header.includes(" of "));

  const frame = await app.waitForIdle();
  expect(frame.header).toBe("3 traces");
  expect(frame.tableRows).toHaveLength(3);
});

test("shows the paused rows after switching tabs and back", async () => {
  const clock = fakeClock(getDateAtSecond(10));
  const app = await renderTraceList();
  app.press("p");
  await app.waitFor((frame) => frame.hints.includes("p resume"));
  clock.set(getDateAtSecond(70));

  await app.receiver.send(
    createTracesRequest({
      service: "service-a",
      spans: [{ name: "operation-z", start: getDate(3000), end: getDate(3001) }],
    }),
  );
  await app.openTab("metrics");
  await app.openTab("traces");

  const frame = await app.waitForIdle();
  expect(frame.header).toBe("3 traces");
  expect(frame.text).not.toContain("operation-z");
});

test("colors each service and the error count", async () => {
  const app = await renderTraceList();

  const row = (await app.captureStyles()).getLine("operation-d");

  expect(row.fg("•")).toBe(getServiceColor("service-c"));
  expect(row.fg("2")).toBe(THEME.textError);
});

test("highlights the selected row only while its region has focus", async () => {
  const app = await renderTraceList();
  await app.waitForSelection("operation-g");

  app.press("shift+tab");
  await app.waitFor((frame) => !frame.hints.includes("/ search"));

  const row = (await app.captureStyles()).getLine("operation-g");
  expect(row.bg("operation-g")).not.toBe(THEME.backgroundSelected);
});

async function searchTraces(app: TestApp, text: string) {
  await app.search(text);
  app.press("return");
  return app.waitFor((frame) => frame.hints.startsWith(`/${text} `));
}

async function clearSearch(app: TestApp) {
  app.press("escape");
  await app.waitFor((frame) => !frame.header.startsWith("/"));
}

test("filters traces by span duration", async () => {
  const app = await renderTraceList();

  await searchTraces(app, "duration>200ms");
  await app.waitFor((frame) => frame.header.endsWith("1 of 3 traces"));
  await app.waitForRows(["operation-d"]);

  await clearSearch(app);
  await searchTraces(app, "duration<10ms");
  await app.waitFor((frame) => frame.header.endsWith("1 of 3 traces"));
  await app.waitForRows(["operation-g"]);
});

test("filters traces by spans whose attribute has a different value", async () => {
  const app = await renderTraceList();

  await searchTraces(app, "attribute.a!=value-b");
  let frame = await app.waitFor((frame) => frame.header.endsWith("1 of 3 traces"));
  await app.waitForRows(["operation-a"]);

  await clearSearch(app);
  await searchTraces(app, "attribute.a!=value-a");
  frame = await app.waitForText("No traces match");
  expect(frame.header).toEndWith("0 of 3 traces");
});

test("compares numeric attributes", async () => {
  const app = await renderPage("traces", {
    send: [
      createTracesRequest({
        service: "service-a",
        spans: [1, 2, 3].map((value) => ({
          name: `operation-${value}`,
          start: getDate(value * 1000),
          end: getDate(value * 1000 + 10),
          attributes: { "attribute.a": value },
        })),
      }),
    ],
  });
  await app.waitFor((frame) => frame.tableRows.length === 3);

  await searchTraces(app, "attribute.a>=2");
  const frame = await app.waitFor((frame) => frame.header.endsWith("2 of 3 traces"));
  expect(frame.tableRows).toMatchObject([
    expect.stringContaining("operation-3"),
    expect.stringContaining("operation-2"),
  ]);
});

test("drops the name column rather than squeezing it on a narrow terminal", async () => {
  const app = await renderTraceList({ size: { width: 75, height: 30 } });

  const frame = await app.waitFor((frame) => frame.tableRows.length === 3);

  expect(frame.lines).toContain("Time ▾ Service Spans Errors Duration");
  expect(frame.tableRows).toContain("12:00:01.000 • service-c 3 2 500.0ms");
});

test("drops columns one by one so the ones left stay whole", async () => {
  const app = await renderTraceList({ size: { width: 50, height: 30 } });

  let frame = await app.waitFor((frame) => frame.lines.includes("Time ▾ Service Duration"));
  expect(frame.tableRows).toContain("12:00:01.000 • service-c 500.0ms");

  app.resize(40, 30);

  frame = await app.waitFor((frame) => frame.lines.includes("Time ▾ Duration"));
  expect(frame.tableRows).toContain("12:00:01.000 500.0ms");
});
