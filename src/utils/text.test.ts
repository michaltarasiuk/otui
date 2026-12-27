import { expect, test } from "bun:test";

import { toOneLine, compareText } from "./text.ts";

test("toOneLine joins lines and runs of spaces into one line", () => {
  expect(toOneLine("value-a    value-b")).toBe("value-a value-b");
  expect(toOneLine("line-a\n\tline-b\r\n\tline-c")).toBe("line-a line-b line-c");
});

test("toOneLine trims the ends", () => {
  expect(toOneLine("  value-a value-b \n")).toBe("value-a value-b");
  expect(toOneLine(" \n ")).toBe("");
});

test("compareText orders numbers inside text by their value", () => {
  expect(compareText("2", "10")).toBeLessThan(0);
  expect(compareText("value-10", "value-9")).toBeGreaterThan(0);
  expect(compareText("value-b", "value-a")).toBeGreaterThan(0);
  expect(compareText("value-a", "value-a")).toBe(0);
});
