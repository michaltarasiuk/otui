import { describe, expect, test } from "bun:test";

import { isDefined } from "#utils/isDefined.ts";
import { SECOND_MS } from "#utils/time.ts";

import { type Distribution, createExplicitBuckets } from "./distribution.ts";
import { getCounterIntervals, getDistributionIntervals } from "./intervals.ts";
import type { DistributionPoint, NumberPoint } from "./series.ts";

function createPoint(seconds: number, value: number, startSeconds: number | null = 0): NumberPoint {
  return {
    time: seconds * SECOND_MS,
    start_time: isDefined(startSeconds) ? startSeconds * SECOND_MS : null,
    value,
  };
}

function createHistogramPoint(
  seconds: number,
  counts: number[],
  startSeconds = 0,
): DistributionPoint {
  const distribution: Distribution = {
    count: counts.reduce((acc, count) => acc + count, 0),
    sum: undefined,
    min: undefined,
    max: undefined,
    buckets: createExplicitBuckets([10], counts),
  };
  return { time: seconds * SECOND_MS, start_time: startSeconds * SECOND_MS, distribution };
}

describe("getCounterIntervals", () => {
  test("turns cumulative points into increases between exports", () => {
    const points = [createPoint(10, 5), createPoint(20, 8), createPoint(30, 15)];

    expect(getCounterIntervals(points, false)).toEqual([
      { start: 10_000, end: 20_000, value: 3 },
      { start: 20_000, end: 30_000, value: 7 },
    ]);
  });

  test("counts a cumulative value since the previous export after a reset", () => {
    expect(getCounterIntervals([createPoint(10, 5), createPoint(20, 2)], false)).toEqual([
      { start: 10_000, end: 20_000, value: 2 },
    ]);
  });

  test("counts a cumulative value from its new start time", () => {
    expect(getCounterIntervals([createPoint(10, 5), createPoint(20, 3, 15)], false)).toEqual([
      { start: 15_000, end: 20_000, value: 3 },
    ]);
  });

  test("uses each delta point's own value from its start time", () => {
    expect(getCounterIntervals([createPoint(10, 5), createPoint(20, 3, 10)], true)).toEqual([
      { start: 0, end: 10_000, value: 5 },
      { start: 10_000, end: 20_000, value: 3 },
    ]);
  });

  test("starts a delta interval no earlier than the previous export", () => {
    expect(getCounterIntervals([createPoint(10, 5), createPoint(20, 3)], true)).toEqual([
      { start: 0, end: 10_000, value: 5 },
      { start: 10_000, end: 20_000, value: 3 },
    ]);
  });

  test("skips delta points without a known or positive length", () => {
    expect(getCounterIntervals([createPoint(10, 5, null), createPoint(20, 3, 20)], true)).toEqual(
      [],
    );
  });
});

describe("getDistributionIntervals", () => {
  test("subtracts cumulative distributions between exports", () => {
    const [interval] = getDistributionIntervals(
      [createHistogramPoint(10, [1, 2]), createHistogramPoint(20, [4, 2])],
      false,
    );

    expect(interval).toMatchObject({ start: 10_000, end: 20_000 });
    expect(interval?.value.buckets).toEqual(createExplicitBuckets([10], [3, 0]));
  });

  test("keeps the whole distribution after a reset", () => {
    const [interval] = getDistributionIntervals(
      [createHistogramPoint(10, [4, 2]), createHistogramPoint(20, [1, 1])],
      false,
    );

    expect(interval?.value.buckets).toEqual(createExplicitBuckets([10], [1, 1]));
  });

  test("uses each delta distribution as it is", () => {
    const intervals = getDistributionIntervals([createHistogramPoint(10, [1, 2])], true);

    expect(intervals).toEqual([
      { start: 0, end: 10_000, value: createHistogramPoint(10, [1, 2]).distribution },
    ]);
  });
});
