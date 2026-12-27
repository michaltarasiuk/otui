import { expect, test } from "bun:test";

import { TIME_BUCKET_MS, type TimeBucket } from "#telemetry/timeBuckets.ts";
import { NOON_MS } from "#testing/clock.ts";
import { DAY_MS, HOUR_MS, SECOND_MS } from "#utils/time.ts";

import {
  getHiddenSides,
  isSameDay,
  formatTimeAxis,
  getTimeColumns,
  formatTimeRange,
} from "./timeColumns.ts";

function createColumn(startMs: number, count = 0, errorCount = 0) {
  return { from: startMs, to: startMs + TIME_BUCKET_MS, count, errorCount } satisfies TimeBucket;
}

function createEmptyColumns(startMs: number, count: number) {
  return Array.from({ length: count }, (_, i) => createColumn(startMs + i * TIME_BUCKET_MS));
}

test("ends the columns at the newest bucket and fills the gaps", () => {
  const buckets = [createColumn(NOON_MS, 2, 1), createColumn(NOON_MS + 20 * SECOND_MS, 3)];

  const columns = getTimeColumns(buckets, NOON_MS + 30 * SECOND_MS, 5, undefined);

  expect(columns).toEqual([
    createColumn(NOON_MS - 10 * SECOND_MS),
    createColumn(NOON_MS, 2, 1),
    createColumn(NOON_MS + 10 * SECOND_MS),
    createColumn(NOON_MS + 20 * SECOND_MS, 3),
    createColumn(NOON_MS + 30 * SECOND_MS),
  ]);
});

test("leaves out buckets before the first column", () => {
  const buckets = [
    createColumn(NOON_MS - 60 * SECOND_MS, 4),
    createColumn(NOON_MS + 30 * SECOND_MS, 1),
  ];

  const columns = getTimeColumns(buckets, NOON_MS + 30 * SECOND_MS, 3, undefined);

  expect(columns.map(({ count }) => count)).toEqual([0, 0, 1]);
});

test("centers the columns on the selected bucket, up to the newest bucket", () => {
  const buckets = [createColumn(NOON_MS - 600 * SECOND_MS, 1), createColumn(NOON_MS, 1)];
  const newestBucketMs = NOON_MS + 30 * SECOND_MS;
  const createSelection = (from: number) => ({ from, to: from + TIME_BUCKET_MS });

  const older = getTimeColumns(
    buckets,
    newestBucketMs,
    5,
    createSelection(NOON_MS - 600 * SECOND_MS),
  );
  const newest = getTimeColumns(buckets, newestBucketMs, 5, createSelection(newestBucketMs));

  expect(older.map(({ from }) => from)).toEqual(
    [-620, -610, -600, -590, -580].map((seconds) => NOON_MS + seconds * SECOND_MS),
  );
  expect(newest.at(-1)?.from).toBe(newestBucketMs);
});

test("has no columns when there is no room for one", () => {
  expect(getTimeColumns([createColumn(NOON_MS, 1)], NOON_MS, 0, undefined)).toEqual([]);
});

test("reports traces before and after the columns", () => {
  const columns = createEmptyColumns(NOON_MS, 3);

  expect(getHiddenSides([createColumn(NOON_MS - 10 * SECOND_MS, 1)], columns)).toEqual({
    earlier: true,
    later: false,
  });
  expect(getHiddenSides([createColumn(NOON_MS + 30 * SECOND_MS, 1)], columns)).toEqual({
    earlier: false,
    later: true,
  });
  expect(getHiddenSides([createColumn(NOON_MS + 10 * SECOND_MS, 1)], columns)).toEqual({
    earlier: false,
    later: false,
  });
  expect(getHiddenSides([], [])).toEqual({ earlier: false, later: false });
});

test("labels a range with the times it starts and ends, to the second under a minute", () => {
  expect(formatTimeRange({ from: NOON_MS, to: NOON_MS + 10_000 }, NOON_MS)).toBe(
    "12:00:00–12:00:10",
  );
  expect(formatTimeRange({ from: NOON_MS, to: NOON_MS + 5 * 60 * 1000 }, NOON_MS)).toBe(
    "12:00–12:05",
  );
});

test("labels the axis to the minute at round times, far enough apart to read", () => {
  const columns = createEmptyColumns(NOON_MS - 30 * SECOND_MS, 20);

  expect(formatTimeAxis(columns, 2, NOON_MS)).toBe(
    `${" ".repeat(6)}12:00${" ".repeat(7)}12:01${" ".repeat(7)}12:02`,
  );
});

test("widens the tick interval when the columns are narrower", () => {
  const columns = createEmptyColumns(NOON_MS - 30 * SECOND_MS, 60);

  expect(formatTimeAxis(columns, 1, NOON_MS).trim().split(/\s+/)).toEqual([
    "12:00",
    "12:02",
    "12:04",
    "12:06",
    "12:08",
  ]);
});

test("dates a range that isn't today", () => {
  const yesterday = NOON_MS - DAY_MS;

  expect(formatTimeRange({ from: yesterday, to: yesterday + 10_000 }, NOON_MS)).toBe(
    "Oct 27 12:00:00–12:00:10",
  );
});

test("dates the first label of an axis that isn't today, and skips the tick it covers", () => {
  const columns = createEmptyColumns(NOON_MS - DAY_MS - 30 * SECOND_MS, 20);

  expect(formatTimeAxis(columns, 2, NOON_MS)).toBe(
    `${" ".repeat(6)}Oct 27 12:00${" ".repeat(12)}12:02`,
  );
});

test("dates the first label after midnight", () => {
  const midnight = NOON_MS + 12 * HOUR_MS;
  const columns = createEmptyColumns(midnight - 90 * SECOND_MS, 30);

  expect(formatTimeAxis(columns, 2, NOON_MS)).toBe(
    `${" ".repeat(6)}23:59${" ".repeat(7)}Oct 29 00:00${" ".repeat(12)}00:02${" ".repeat(7)}00:03`,
  );
});

test("skips a tick whose label would run past the last column", () => {
  const columns = createEmptyColumns(NOON_MS - 20 * SECOND_MS, 4);

  expect(formatTimeAxis(columns, 2)).toBe("");
});

test("has no axis without columns", () => {
  expect(formatTimeAxis([], 2)).toBe("");
});

test("isSameDay compares calendar days, not 24-hour spans", () => {
  const endOfDay = Date.parse("2026-10-28T23:59:59.999Z");

  expect(isSameDay(Date.parse("2026-10-28T00:00:00.000Z"), endOfDay)).toBe(true);
  expect(isSameDay(endOfDay, endOfDay + 1)).toBe(false);
});
