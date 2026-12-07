import { expect, test } from "bun:test";

import { renderApp } from "#testing/app.tsx";
import { THEME } from "#ui/theme.ts";
import { collapseWhitespace } from "#utils/text.ts";

test("lists every key of the focused page in a help overlay", async () => {
  const app = await renderApp();
  await app.openTab("traces");
  app.press("tab");
  await app.waitFor((frame) => frame.onList);

  app.press("?");

  const frame = await app.waitForText("Keys");
  for (const line of [
    "/ search",
    "s status",
    "shift+o reverse",
    "shift+tab previous region",
    "ctrl+l clear telemetry",
  ]) {
    expect(collapseWhitespace(frame.text)).toContain(line);
  }

  app.press("escape");
  await app.waitFor((frame) => !frame.text.includes("Keys") && frame.hints.includes("/ search"));
});

test("types ? into the search instead of opening help", async () => {
  const app = await renderApp();
  await app.openTab("traces");
  app.press("tab");
  await app.waitFor((frame) => frame.onList);
  await app.search("?");

  const frame = await app.waitForText("/?");
  expect(frame.text).not.toContain("Keys");
});

test("offers only the search's keys while typing a search", async () => {
  const app = await renderApp();
  await app.openTab("traces");
  app.press("tab");
  await app.waitFor((frame) => frame.onList);
  await app.search("operation");

  let frame = await app.waitFor((frame) => frame.hints.startsWith("/operation"));
  expect(frame.hints).toEndWith("return apply escape clear");

  app.press("tab");
  await app.type("s");
  frame = await app.waitFor((frame) => frame.hints.startsWith("/operations"));
  expect(frame.hints).toEndWith("return apply escape clear");
});

test("scrolls the help overlay in a short terminal", async () => {
  const app = await renderApp({ size: { width: 50, height: 12 } });
  await app.openTab("traces");
  app.press("tab");
  await app.waitFor((frame) => frame.onList);

  app.press("?");

  let text = collapseWhitespace((await app.waitForText("Keys")).text);
  expect(text).toContain("tab next region");
  expect(text).toContain("escape close ctrl+d scroll");
  expect(text).not.toContain("p pause");

  app.press("ctrl+d");

  const frame = await app.waitFor((frame) => collapseWhitespace(frame.text).includes("p pause"));
  text = collapseWhitespace(frame.text);
  expect(text).toContain("ctrl+l clear telemetry");
  expect(text).toContain("escape close ctrl+d scroll");
});

test("lists the arrow keys that switch tabs while the tab bar is focused", async () => {
  const app = await renderApp();
  await app.waitForText("Waiting for traces...");

  app.press("?");

  const text = collapseWhitespace((await app.waitForText("Keys")).text);
  expect(text).toContain("right next tab");
  expect(text).toContain("left previous tab");
});

test("draws the help overlay's text in the overlay text color", async () => {
  const app = await renderApp();
  await app.openTab("traces");
  app.press("tab");
  await app.waitFor((frame) => frame.onList);

  app.press("?");
  await app.waitForText("Keys");

  const frame = await app.captureStyles();
  expect(frame.line("Keys").fg("Keys")).toBe(THEME.textOverlay);
  expect(frame.line("clear telemetry").fg("ctrl+l")).toBe(THEME.textOverlay);
});
