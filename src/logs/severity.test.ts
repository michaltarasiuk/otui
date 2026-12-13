import { expect, test } from "bun:test";

import { lowestSeverityNumber, severityLevel } from "./severity.ts";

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
  expect(severityLevel(severityNumber)).toBe(level);
});

test("has no level for an unset or out-of-range severity number", () => {
  expect(severityLevel(null)).toBeUndefined();
  expect(severityLevel(0)).toBeUndefined();
  expect(severityLevel(25)).toBeUndefined();
});

test("starts each level at its lowest severity number", () => {
  expect(lowestSeverityNumber("TRACE")).toBe(1);
  expect(lowestSeverityNumber("INFO")).toBe(9);
  expect(lowestSeverityNumber("ERROR")).toBe(17);
  expect(severityLevel(lowestSeverityNumber("FATAL"))).toBe("FATAL");
});
