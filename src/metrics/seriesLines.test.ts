import { describe, expect, test } from "bun:test";

import { type Distribution, createExplicitBuckets } from "./distribution.ts";
import {
  type ChartWindow,
  getMaxGap,
  getAverageLine,
  getQuantileLines,
  getRateLine,
} from "./seriesLines.ts";

const CHART_WINDOW: ChartWindow = { start: 0, end: 10_000, slotCount: 10 };

function createDistribution(counts: number[]): Distribution {
  return {
    count: counts.reduce((acc, count) => acc + count, 0),
    sum: undefined,
    min: 0,
    max: 100,
    buckets: createExplicitBuckets([10, 100], counts),
  };
}

describe("getAverageLine", () => {
  test("averages the samples in each slot", () => {
    const samples = [
      { time: 0, value: 2 },
      { time: 500, value: 4 },
      { time: 1500, value: 10 },
    ];

    expect(getAverageLine(samples, CHART_WINDOW).slice(0, 3)).toEqual([3, 10, undefined]);
  });

  test("puts a sample at the window end in the last slot", () => {
    expect(getAverageLine([{ time: 10_000, value: 7 }], CHART_WINDOW).at(-1)).toBe(7);
  });

  test("drops samples outside the window", () => {
    const samples = [
      { time: -1, value: 1 },
      { time: 10_001, value: 1 },
    ];

    expect(getAverageLine(samples, CHART_WINDOW)).toEqual(
      Array.from({ length: 10 }, () => undefined),
    );
  });
});

describe("getRateLine", () => {
  test("divides the increases ending in each slot by their length", () => {
    const intervals = [
      { start: 0, end: 1000, value: 5 },
      { start: 1000, end: 1500, value: 10 },
      { start: 1500, end: 4500, value: 3 },
    ];

    expect(getRateLine(intervals, CHART_WINDOW).slice(0, 5)).toEqual([
      undefined,
      10,
      undefined,
      undefined,
      1,
    ]);
  });
});

describe("getQuantileLines", () => {
  test("merges the distributions ending in each slot before taking quantiles", () => {
    const intervals = [
      { start: 0, end: 100, value: createDistribution([2, 0, 0]) },
      { start: 100, end: 200, value: createDistribution([0, 2, 0]) },
      { start: 1000, end: 1200, value: createDistribution([0, 0, 4]) },
    ];

    const [median, max] = getQuantileLines(intervals, [0.5, 1], CHART_WINDOW);

    expect(median?.slice(0, 3)).toEqual([10, 100, undefined]);
    expect(max?.slice(0, 3)).toEqual([100, 100, undefined]);
  });

  test("keeps the first distribution of a slot when the next has other bounds", () => {
    const otherBounds = {
      ...createDistribution([0, 0, 0]),
      buckets: createExplicitBuckets([50], [0, 9]),
    };
    const intervals = [
      { start: 0, end: 100, value: createDistribution([4, 0, 0]) },
      { start: 100, end: 200, value: otherBounds },
    ];

    const [median] = getQuantileLines(intervals, [0.5], CHART_WINDOW);

    expect(median?.[0]).toBe(5);
  });
});

describe("getMaxGap", () => {
  test("allows three missed exports before breaking the line", () => {
    expect(getMaxGap([0, 1000, 2000, 3000, 9000], CHART_WINDOW)).toBe(3);
  });

  test("allows at least one slot", () => {
    expect(getMaxGap([], CHART_WINDOW)).toBe(1);
    expect(getMaxGap([500], CHART_WINDOW)).toBe(1);
    expect(getMaxGap([500, 500], CHART_WINDOW)).toBe(1);
  });
});
