import { expect, test } from "bun:test";

import { collapseWhitespace, compareNatural } from "./text.ts";

test("collapseWhitespace joins lines and runs of spaces into one line", () => {
  expect(collapseWhitespace("value-a    value-b")).toBe("value-a value-b");
  expect(collapseWhitespace("line-a\n\tline-b\r\n\tline-c")).toBe("line-a line-b line-c");
});

test("collapseWhitespace trims the ends", () => {
  expect(collapseWhitespace("  value-a value-b \n")).toBe("value-a value-b");
  expect(collapseWhitespace(" \n ")).toBe("");
});

test("compareNatural orders numbers inside text by their value", () => {
  expect(compareNatural("2", "10")).toBeLessThan(0);
  expect(compareNatural("value-10", "value-9")).toBeGreaterThan(0);
  expect(compareNatural("value-b", "value-a")).toBeGreaterThan(0);
  expect(compareNatural("value-a", "value-a")).toBe(0);
});
