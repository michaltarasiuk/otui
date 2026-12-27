import { expect, test } from "bun:test";

import { getMinSeverityNumber, getSeverityLevel } from "./severity.ts";

test.each([
  [1, "TRACE"],
  [4, "TRACE"],
  [5, "DEBUG"],
  [9, "INFO"],
  [13, "WARN"],
  [16, "WARN"],
  [17, "ERROR"],
  [21, "FATAL"],
  [24, "FATAL"],
] as const)("reads severity number %d as %s", (severityNumber, level) => {
  expect(getSeverityLevel(severityNumber)).toBe(level);
});

test("has no level for an unset or out-of-range severity number", () => {
  expect(getSeverityLevel(null)).toBeUndefined();
  expect(getSeverityLevel(0)).toBeUndefined();
  expect(getSeverityLevel(25)).toBeUndefined();
});

test("starts each level at its lowest severity number", () => {
  expect(getMinSeverityNumber("TRACE")).toBe(1);
  expect(getMinSeverityNumber("INFO")).toBe(9);
  expect(getMinSeverityNumber("ERROR")).toBe(17);
  expect(getSeverityLevel(getMinSeverityNumber("FATAL"))).toBe("FATAL");
});
