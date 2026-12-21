import { expect, test } from "bun:test";

import {
  formatBytes,
  formatDuration,
  formatFilteredCount,
  formatJson,
  formatSignedDuration,
  formatTime,
  formatTimeAgo,
  shortenId,
} from "./format.ts";

test("formatDuration picks microseconds, milliseconds, or seconds", () => {
  expect(formatDuration(0)).toBe("0µs");
  expect(formatDuration(0.25)).toBe("250µs");
  expect(formatDuration(12.34)).toBe("12.3ms");
  expect(formatDuration(1500)).toBe("1.50s");
  expect(formatDuration(59_990)).toBe("59.99s");
});

test("formatDuration shows minutes, hours, and days past a minute", () => {
  expect(formatDuration(60_000)).toBe("1m 0s");
  expect(formatDuration(61_234)).toBe("1m 1s");
  expect(formatDuration(3_599_000)).toBe("59m 59s");
  expect(formatDuration(3_600_000)).toBe("1h 0m");
  expect(formatDuration(90_000_000)).toBe("1d 1h");
  expect(formatDuration(259_200_000)).toBe("3d 0h");
});

test("formatDuration rounds into the next unit past a minute", () => {
  expect(formatDuration(59_996)).toBe("1m 0s");
  expect(formatDuration(3_599_600)).toBe("1h 0m");
  expect(formatDuration(86_399_000)).toBe("1d 0h");
});

test("formatDuration rounds before choosing the unit", () => {
  expect(formatDuration(0.9996)).toBe("1.0ms");
  expect(formatDuration(999.96)).toBe("1.00s");
});

test("formatDuration rejects a negative duration", () => {
  expect(() => formatDuration(-5)).toThrow("Duration must not be negative: -5ms");
});

test("formatSignedDuration signs the duration", () => {
  expect(formatSignedDuration(0)).toBe("+0µs");
  expect(formatSignedDuration(12.34)).toBe("+12.3ms");
  expect(formatSignedDuration(-1500)).toBe("-1.50s");
});

test("formatTimeAgo rounds down to whole seconds, minutes, or hours", () => {
  expect(formatTimeAgo(999)).toBe("just now");
  expect(formatTimeAgo(1000)).toBe("1s ago");
  expect(formatTimeAgo(59_999)).toBe("59s ago");
  expect(formatTimeAgo(60_000)).toBe("1m ago");
  expect(formatTimeAgo(3_599_999)).toBe("59m ago");
  expect(formatTimeAgo(90_000_000)).toBe("25h ago");
});

test("formatTime shows a 24-hour time down to the given precision", () => {
  const afternoon = Date.parse("2026-10-28T13:05:09.007Z");
  const midnight = Date.parse("2026-10-28T00:00:00.000Z");
  const lastMoment = Date.parse("2026-10-28T23:59:59.999Z");

  expect(formatTime(afternoon)).toBe("13:05:09.007");
  expect(formatTime(afternoon, "second")).toBe("13:05:09");
  expect(formatTime(afternoon, "minute")).toBe("13:05");
  expect(formatTime(midnight, "minute")).toBe("00:00");
  expect(formatTime(lastMoment)).toBe("23:59:59.999");
});

test("formatFilteredCount names the total only when some are hidden", () => {
  expect(formatFilteredCount(3, 3, "log")).toBe("3 logs");
  expect(formatFilteredCount(1, 1, "log")).toBe("1 log");
  expect(formatFilteredCount(2, 1_500, "log")).toBe("2 of 1,500 logs");
  expect(formatFilteredCount(1, 5, "log")).toBe("1 of 5 logs");
});

test("formatJson indents objects and arrays", () => {
  expect(formatJson('{"field-a":"value-a","field-b":200}')).toBe(
    '{\n  "field-a": "value-a",\n  "field-b": 200\n}',
  );
  expect(formatJson("[200,503]")).toBe("[\n  200,\n  503\n]");
});

test("formatJson keeps scalars and text that isn't JSON as written", () => {
  expect(formatJson("1.0")).toBe("1.0");
  expect(formatJson('"OK"')).toBe('"OK"');
  expect(formatJson("null")).toBe("null");
  expect(formatJson("message-a")).toBe("message-a");
  expect(formatJson('{"field-a":')).toBe('{"field-a":');
});

test("formatBytes stays in the smallest unit that fits", () => {
  expect(formatBytes(0)).toBe("0 B");
  expect(formatBytes(512)).toBe("512 B");
  expect(formatBytes(1000)).toBe("1000 B");
  expect(formatBytes(1536)).toBe("1.5 KiB");
  expect(formatBytes(2 * 1024 ** 2)).toBe("2.0 MiB");
  expect(formatBytes(2048 * 1024 ** 4)).toBe("2.0 PiB");
});

test("formatBytes rounds before choosing the unit", () => {
  expect(formatBytes(1023.96)).toBe("1.0 KiB");
  expect(formatBytes(1.2e18)).toBe("1.0 EiB");
});

test("formatBytes keeps growing in the largest unit", () => {
  expect(formatBytes(2048 * 1024 ** 6)).toBe("2048.0 EiB");
});

test("shortenId keeps the first eight characters", () => {
  expect(shortenId("4bf92f3577b34da6a3ce929d0e0e4736")).toBe("4bf92f35");
});
