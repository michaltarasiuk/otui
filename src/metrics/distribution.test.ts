import { describe, expect, test } from "bun:test";

import {
  addDistributions,
  toBuckets,
  limitBuckets,
  type Distribution,
  createExplicitBuckets,
  createExponentialBuckets,
  hasNegativeCounts,
  getQuantile,
  subtractDistributions,
} from "./distribution.ts";

type Stats = Partial<Pick<Distribution, "sum" | "min" | "max">>;

function sumCounts(counts: number[]) {
  return counts.reduce((acc, count) => acc + count, 0);
}

function createExplicitDistribution(
  bounds: number[],
  counts: number[],
  stats: Stats = {},
): Distribution {
  return {
    count: sumCounts(counts),
    sum: undefined,
    min: undefined,
    max: undefined,
    ...stats,
    buckets: createExplicitBuckets(bounds, counts),
  };
}

function createExponentialDistribution(
  scale: number,
  positive: Record<number, number>,
  {
    negative = {},
    zeroCount = 0,
    zeroThreshold = 0,
    ...stats
  }: Stats & { negative?: Record<number, number>; zeroCount?: number; zeroThreshold?: number } = {},
): Distribution {
  function createIndexedCounts(counts: Record<number, number>) {
    return Object.entries(counts).map(([index, count]) => ({ index: Number(index), count }));
  }

  return {
    count: zeroCount + sumCounts(Object.values(positive)) + sumCounts(Object.values(negative)),
    sum: undefined,
    min: undefined,
    max: undefined,
    ...stats,
    buckets: createExponentialBuckets({
      scale,
      zeroCount,
      zeroThreshold,
      positive: createIndexedCounts(positive),
      negative: createIndexedCounts(negative),
    }),
  };
}

describe("toBuckets", () => {
  test("opens the first and last explicit buckets to infinity", () => {
    expect(toBuckets(createExplicitDistribution([10, 20], [1, 2, 3]))).toEqual([
      { lower: -Infinity, upper: 10, count: 1 },
      { lower: 10, upper: 20, count: 2 },
      { lower: 20, upper: Infinity, count: 3 },
    ]);
  });

  test("orders exponential buckets from negative through zero to positive", () => {
    const distribution = createExponentialDistribution(
      0,
      { 0: 2, 2: 3 },
      { negative: { 0: 4 }, zeroCount: 1 },
    );

    expect(toBuckets(distribution)).toEqual([
      { lower: -2, upper: -1, count: 4 },
      { lower: -0, upper: 0, count: 1 },
      { lower: 1, upper: 2, count: 2 },
      { lower: 2, upper: 4, count: 0 },
      { lower: 4, upper: 8, count: 3 },
    ]);
  });

  test("widens the zero bucket to the zero threshold", () => {
    const [, zero] = toBuckets(
      createExponentialDistribution(0, {}, { negative: { 0: 1 }, zeroThreshold: 0.5 }),
    );

    expect(zero).toEqual({ lower: -0.5, upper: 0.5, count: 0 });
  });
});

describe("getQuantile", () => {
  const distribution = createExplicitDistribution([10, 20, 50], [0, 4, 4, 2], { min: 12, max: 80 });

  test("interpolates inside the bucket that holds the rank", () => {
    expect(getQuantile(distribution, 0.5)).toBe(27.5);
    expect(getQuantile(distribution, 0.95)).toBe(72.5);
  });

  test("keeps quantiles between the recorded min and max", () => {
    expect(getQuantile(distribution, 0)).toBe(12);
    expect(getQuantile(distribution, 1)).toBe(80);
  });

  test("uses the finite edge of an unbounded bucket without a recorded min or max", () => {
    expect(getQuantile(createExplicitDistribution([10, 20, 50], [0, 4, 4, 2]), 0.95)).toBe(50);
    expect(getQuantile(createExplicitDistribution([10], [4, 0]), 0.5)).toBe(10);
  });

  test("has no quantile for an empty distribution", () => {
    expect(getQuantile(createExplicitDistribution([10], [0, 0]), 0.5)).toBeUndefined();
  });

  test("has no quantile for a single unbounded bucket", () => {
    expect(getQuantile(createExplicitDistribution([], [5]), 0.5)).toBeUndefined();
  });

  test("interpolates exponential buckets", () => {
    expect(getQuantile(createExponentialDistribution(0, { 1: 4 }), 0.5)).toBe(3);
    expect(getQuantile(createExponentialDistribution(0, { 1: 4 }, { max: 3.5 }), 1)).toBe(3.5);
  });

  test("reaches negative values through the negative buckets", () => {
    const distribution = createExponentialDistribution(0, { 1: 2 }, { negative: { 1: 2 } });

    expect(getQuantile(distribution, 0.5)).toBe(-2);
    expect(getQuantile(distribution, 0.75)).toBe(3);
  });
});

describe("addDistributions", () => {
  test("adds explicit buckets with the same bounds", () => {
    const a = createExplicitDistribution([10], [1, 2], { sum: 30, min: 4, max: 15 });
    const b = createExplicitDistribution([10], [3, 4], { sum: 70, min: 2, max: 12 });

    expect(addDistributions(a, b)).toEqual(
      createExplicitDistribution([10], [4, 6], { sum: 100, min: 2, max: 15 }),
    );
  });

  test("leaves sum, min, and max unknown when either side lacks them", () => {
    const sum = addDistributions(
      createExplicitDistribution([10], [1, 2], { sum: 30 }),
      createExplicitDistribution([10], [3, 4]),
    );

    expect(sum).toMatchObject({ count: 10, sum: undefined, min: undefined, max: undefined });
  });

  test("cannot add explicit buckets with different bounds", () => {
    expect(
      addDistributions(
        createExplicitDistribution([10], [1, 2]),
        createExplicitDistribution([20], [1, 2]),
      ),
    ).toBeUndefined();
  });

  test("cannot add explicit and exponential buckets", () => {
    expect(
      addDistributions(
        createExplicitDistribution([10], [1, 2]),
        createExponentialDistribution(0, { 0: 3 }),
      ),
    ).toBeUndefined();
  });

  test("adds exponential buckets at the lower of the two scales", () => {
    const highScale = createExponentialDistribution(
      1,
      { 0: 1, 1: 1, 2: 1, 3: 1 },
      { zeroCount: 1, zeroThreshold: 0.1 },
    );
    const lowScale = createExponentialDistribution(
      0,
      { 0: 2 },
      { zeroCount: 2, zeroThreshold: 0.2 },
    );

    expect(addDistributions(highScale, lowScale)).toEqual(
      createExponentialDistribution(0, { 0: 4, 1: 2 }, { zeroCount: 3, zeroThreshold: 0.2 }),
    );
  });
});

describe("subtractDistributions", () => {
  test("subtracts counts and sums, and drops min and max", () => {
    const later = createExplicitDistribution([10], [5, 7], { sum: 120, min: 1, max: 30 });
    const earlier = createExplicitDistribution([10], [2, 3], { sum: 50, min: 1, max: 20 });

    expect(subtractDistributions(later, earlier)).toEqual({
      count: 7,
      sum: 70,
      min: undefined,
      max: undefined,
      buckets: createExplicitBuckets([10], [3, 4]),
    });
  });

  test("cannot subtract incompatible buckets", () => {
    expect(
      subtractDistributions(
        createExplicitDistribution([10], [5, 7]),
        createExplicitDistribution([10, 20], [1, 1, 1]),
      ),
    ).toBeUndefined();
  });
});

describe("hasNegativeCounts", () => {
  test("is false for a distribution of observations", () => {
    expect(hasNegativeCounts(createExplicitDistribution([10], [1, 2]))).toBe(false);
    expect(
      hasNegativeCounts(createExponentialDistribution(0, { 0: 1 }, { negative: { 0: 1 } })),
    ).toBe(false);
  });

  test("finds a negative count left by subtracting across a reset", () => {
    expect(hasNegativeCounts({ ...createExplicitDistribution([10], [0, 0]), count: -1 })).toBe(
      true,
    );
    expect(hasNegativeCounts(createExplicitDistribution([10], [-1, 2]))).toBe(true);
    expect(hasNegativeCounts(createExponentialDistribution(0, { 0: 1 }, { zeroCount: -1 }))).toBe(
      true,
    );
    expect(
      hasNegativeCounts(createExponentialDistribution(0, { 0: 2 }, { negative: { 3: -2 } })),
    ).toBe(true);
  });
});

describe("limitBuckets", () => {
  function createSameCounts(first: number, last: number, count: number) {
    return Object.fromEntries(
      Array.from({ length: last - first + 1 }, (_, i) => [first + i, count]),
    );
  }

  test("halves exponential resolution until the buckets fit", () => {
    const limited = limitBuckets(createExponentialDistribution(3, createSameCounts(0, 19, 1)), 16);

    expect(limited.buckets).toEqual(
      createExponentialDistribution(2, createSameCounts(0, 9, 2)).buckets,
    );
  });

  test("counts negative and positive buckets together", () => {
    const distribution = createExponentialDistribution(0, createSameCounts(0, 9, 1), {
      negative: createSameCounts(0, 9, 1),
    });
    const limited = limitBuckets(distribution, 16);

    expect(limited.buckets).toMatchObject({ scale: -1 });
    expect(toBuckets(limited)).toHaveLength(5 + 1 + 5);
  });

  test("keeps bucket boundaries aligned for values below one", () => {
    const limited = limitBuckets(createExponentialDistribution(0, createSameCounts(-4, 15, 1)), 16);

    expect(toBuckets(limited).slice(1, 3)).toEqual([
      { lower: 1 / 16, upper: 1 / 4, count: 2 },
      { lower: 1 / 4, upper: 1, count: 2 },
    ]);
  });

  test("keeps explicit buckets as they are", () => {
    const bounds = Array.from({ length: 30 }, (_, i) => i + 1);
    const distribution = createExplicitDistribution(
      bounds,
      Array.from({ length: bounds.length + 1 }, () => 1),
    );

    expect(limitBuckets(distribution, 16)).toEqual(distribution);
  });
});
