import { expect, test } from "bun:test";

import { formatShownCount, round, roundSignificant } from "./number.ts";

test("roundSignificant keeps the given number of significant digits", () => {
  expect(roundSignificant(0.8800000000000001, 6)).toBe(0.88);
  expect(roundSignificant(0.000_012_345_678, 3)).toBe(0.000_012_3);
  expect(roundSignificant(123_456_789, 3)).toBe(123_000_000);
  expect(roundSignificant(0, 3)).toBe(0);
});

test("round keeps the given number of decimals", () => {
  expect(round(12.34, 1)).toBe(12.3);
  expect(round(12.35, 1)).toBe(12.4);
  expect(round(999.96, 1)).toBe(1000);
  expect(round(1.005, 0)).toBe(1);
});

test("formatShownCount names the total only when some are hidden", () => {
  expect(formatShownCount(3, 3, "log")).toBe("3 logs");
  expect(formatShownCount(1, 1, "log")).toBe("1 log");
  expect(formatShownCount(2, 1_500, "log")).toBe("2 of 1,500 logs");
  expect(formatShownCount(1, 5, "log")).toBe("1 of 5 logs");
});
