import { expect, test } from "bun:test";

import {
  clamp,
  formatCount,
  formatInteger,
  formatShownCount,
  round,
  roundSignificant,
} from "./number.ts";

test("clamp limits a value to the range", () => {
  expect(clamp(5, 0, 10)).toBe(5);
  expect(clamp(-3, 0, 10)).toBe(0);
  expect(clamp(12, 0, 10)).toBe(10);
});

test("roundSignificant keeps the given number of significant digits", () => {
  expect(roundSignificant(0.8800000000000001, 6)).toBe(0.88);
  expect(roundSignificant(0.000_012_345_678, 3)).toBe(0.000_012_3);
  expect(roundSignificant(123_456_789, 3)).toBe(123_000_000);
  expect(roundSignificant(0, 3)).toBe(0);
});

test("clamp prefers the minimum when the range is empty", () => {
  expect(clamp(5, 0, -1)).toBe(0);
});

test("round keeps the given number of decimals", () => {
  expect(round(12.34, 1)).toBe(12.3);
  expect(round(12.35, 1)).toBe(12.4);
  expect(round(999.96, 1)).toBe(1000);
  expect(round(1.005, 0)).toBe(1);
});

test("formatInteger groups thousands", () => {
  expect(formatInteger(0)).toBe("0");
  expect(formatInteger(12_345)).toBe("12,345");
  expect(formatInteger(1234.6)).toBe("1,235");
});

test("formatCount pluralizes the noun", () => {
  expect(formatCount(1, "span")).toBe("1 span");
  expect(formatCount(0, "span")).toBe("0 spans");
  expect(formatCount(12_345, "span")).toBe("12,345 spans");
  expect(formatCount(4, "series", "series")).toBe("4 series");
});

test("formatShownCount names the total only when some are hidden", () => {
  expect(formatShownCount(3, 3, "log")).toBe("3 logs");
  expect(formatShownCount(1, 1, "log")).toBe("1 log");
  expect(formatShownCount(2, 1_500, "log")).toBe("2 of 1,500 logs");
  expect(formatShownCount(1, 5, "log")).toBe("1 of 5 logs");
});
