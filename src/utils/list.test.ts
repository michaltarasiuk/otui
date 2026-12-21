import { expect, test } from "bun:test";

import { cycle, findNext } from "./list.ts";

const VIEWS = ["traces", "metrics", "logs"] as const;

test("cycle steps to the following and the preceding item", () => {
  expect(cycle(VIEWS, "traces", 1)).toBe("metrics");
  expect(cycle(VIEWS, "logs", -1)).toBe("metrics");
});

test("cycle wraps around the ends", () => {
  expect(cycle(VIEWS, "logs", 1)).toBe("traces");
  expect(cycle(VIEWS, "traces", -1)).toBe("logs");
});

test("cycle enters at the first or the last item when the current one is missing", () => {
  const values: [string, ...string[]] = ["value-a", "value-b", "value-c"];

  expect(cycle(values, "value-d", 1)).toBe("value-a");
  expect(cycle(values, "value-d", -1)).toBe("value-c");
});

test("cycle treats undefined as an item", () => {
  const severities = [undefined, "WARN", "ERROR"] as const;

  expect(cycle(severities, undefined, 1)).toBe("WARN");
  expect(cycle(severities, "ERROR", 1)).toBeUndefined();
  expect(cycle(severities, undefined, -1)).toBe("ERROR");
});

test("findNext searches past the start in the given direction and wraps around", () => {
  const values = ["match-a", "other", "match-b", "other"];

  expect(findNext(values, 0, 1, (value) => value.startsWith("match"))).toBe(2);
  expect(findNext(values, 2, 1, (value) => value.startsWith("match"))).toBe(0);
  expect(findNext(values, 0, -1, (value) => value.startsWith("match"))).toBe(2);
});

test("findNext comes back to the start last", () => {
  expect(findNext(["match", "other"], 0, 1, (value) => value === "match")).toBe(0);
});

test("findNext gives undefined when nothing matches", () => {
  expect(findNext(["other"], 0, 1, (value) => value === "match")).toBeUndefined();
  expect(findNext([], 0, 1, () => true)).toBeUndefined();
});
