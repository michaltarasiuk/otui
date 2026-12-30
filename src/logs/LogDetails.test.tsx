import { expect, test } from "bun:test";

import { renderPage } from "#testing/app.tsx";
import { getDate } from "#testing/clock.ts";
import { renderLogList } from "#testing/fixtures/logs.ts";
import { createLogsRequest } from "#testing/fixtures/otlp.ts";
import { failedTraceId, failedRootSpanId } from "#testing/fixtures/traces.ts";

test("shows the selected log's body, attributes, resource, and scope", async () => {
  const app = await renderLogList({ size: { width: 120, height: 45 } });

  app.press("end");
  const frame = await app.waitFor((frame) => frame.details.includes("attribute.a value-a"));

  expect(frame.details).toEqual([
    `INFO • service-c 12:00:00.000 ${failedTraceId} ${failedRootSpanId}`,
    "Body",
    "message-a",
    "Attributes",
    "attribute.a value-a",
    "Resource",
    "resource.a value-a",
    "service.name service-c",
    "Scope",
    "name scope-a",
  ]);
});

test("lists the scope's attributes under its name", async () => {
  const app = await renderPage("logs", {
    send: [
      createLogsRequest({
        service: "service-a",
        scope: { name: "scope-a", attributes: { "attribute.s": "value-s" } },
        logs: [{ time: getDate(0), body: "message-a" }],
      }),
    ],
  });

  const frame = await app.waitForText("Scope");

  expect(frame.details.slice(-3)).toEqual(["Scope", "name scope-a", "attribute.s value-s"]);
});

test("pretty-prints a JSON body", async () => {
  const app = await renderLogList();

  await app.selectRow("field-a");
  const frame = await app.waitForText('"field-b": 200');

  expect(frame.details).toEqual([
    "DEBUG • service-h 12:00:03.000",
    "Body",
    "{",
    '"field-a": "value-a",',
    '"field-b": 200',
    "}",
    "Resource",
    "service.name service-h",
  ]);
});

test("scrolls the log panel down and back up", async () => {
  const body = ["message-a", ...Array.from({ length: 40 }, (_, i) => `line-${i + 100}`)].join("\n");
  const app = await renderPage("logs", {
    send: [createLogsRequest({ service: "service-a", logs: [{ time: getDate(0), body }] })],
  });
  await app.waitFor(
    (frame) => frame.text.includes("Logs over time") && frame.details.includes("message-a"),
  );

  app.press("ctrl+d");
  await app.waitFor((frame) => !frame.details.includes("message-a"));

  app.press("ctrl+u");
  await app.waitFor((frame) => frame.details.includes("message-a"));
});
