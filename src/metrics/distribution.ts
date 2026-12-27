import { isDefined } from "#utils/isDefined.ts";

export interface Bucket {
  lower: number;
  upper: number;
  count: number;
}

interface ExplicitBuckets {
  kind: "explicit";
  bounds: number[];
  counts: number[];
}

interface ExponentialBuckets {
  kind: "exponential";
  scale: number;
  zeroCount: number;
  zeroThreshold: number;
  positive: Map<number, number>;
  negative: Map<number, number>;
}

export interface Distribution {
  count: number;
  sum: number | undefined;
  min: number | undefined;
  max: number | undefined;
  buckets: ExplicitBuckets | ExponentialBuckets;
}

interface IndexedCount {
  index: number;
  count: number;
}

export function createExplicitBuckets(bounds: number[], counts: number[]) {
  return { kind: "explicit", bounds, counts } satisfies ExplicitBuckets;
}

interface ExponentialCounts {
  scale: number;
  zeroCount: number;
  zeroThreshold: number;
  positive: IndexedCount[];
  negative: IndexedCount[];
}

export function createExponentialBuckets({
  scale,
  zeroCount,
  zeroThreshold,
  positive,
  negative,
}: ExponentialCounts) {
  return {
    kind: "exponential",
    scale,
    zeroCount,
    zeroThreshold,
    positive: new Map(positive.map(({ index, count }) => [index, count])),
    negative: new Map(negative.map(({ index, count }) => [index, count])),
  } satisfies ExponentialBuckets;
}

function lowerScale(counts: Map<number, number>, steps: number) {
  if (steps === 0) {
    return counts;
  }
  const merged = new Map<number, number>();

  for (const [index, count] of counts) {
    const targetIndex = index >> steps;
    merged.set(targetIndex, (merged.get(targetIndex) ?? 0) + count);
  }

  return merged;
}

function toScale(buckets: ExponentialBuckets, scale: number) {
  const steps = buckets.scale - scale;
  return {
    ...buckets,
    scale,
    positive: lowerScale(buckets.positive, steps),
    negative: lowerScale(buckets.negative, steps),
  };
}

function combineCounts(a: Map<number, number>, b: Map<number, number>, sign: 1 | -1) {
  const combined = new Map(a);

  for (const [index, count] of b) {
    combined.set(index, (combined.get(index) ?? 0) + sign * count);
  }

  return combined;
}

function hasSameBounds(a: ExplicitBuckets, b: ExplicitBuckets) {
  return a.bounds.length === b.bounds.length && a.bounds.every((bound, i) => bound === b.bounds[i]);
}

function combineBuckets(
  a: ExplicitBuckets | ExponentialBuckets,
  b: ExplicitBuckets | ExponentialBuckets,
  sign: 1 | -1,
) {
  if (a.kind === "explicit" && b.kind === "explicit") {
    if (!hasSameBounds(a, b)) {
      return undefined;
    }
    const counts = a.counts.map((count, i) => count + sign * (b.counts[i] ?? 0));
    return createExplicitBuckets(a.bounds, counts);
  }
  if (a.kind === "exponential" && b.kind === "exponential") {
    const scale = Math.min(a.scale, b.scale);
    const scaledA = toScale(a, scale);
    const scaledB = toScale(b, scale);
    return {
      kind: "exponential",
      scale,
      zeroCount: a.zeroCount + sign * b.zeroCount,
      zeroThreshold: Math.max(a.zeroThreshold, b.zeroThreshold),
      positive: combineCounts(scaledA.positive, scaledB.positive, sign),
      negative: combineCounts(scaledA.negative, scaledB.negative, sign),
    } satisfies ExponentialBuckets;
  }
  return undefined;
}

export function hasNegativeCounts({ count, buckets }: Distribution) {
  if (count < 0) {
    return true;
  }
  if (buckets.kind === "explicit") {
    return buckets.counts.some((bucketCount) => bucketCount < 0);
  }
  return (
    buckets.zeroCount < 0 ||
    [...buckets.positive.values(), ...buckets.negative.values()].some(
      (bucketCount) => bucketCount < 0,
    )
  );
}

function combineValues(
  a: number | undefined,
  b: number | undefined,
  combine: (a: number, b: number) => number,
) {
  return isDefined(a) && isDefined(b) ? combine(a, b) : undefined;
}

export function addDistributions(a: Distribution, b: Distribution) {
  const buckets = combineBuckets(a.buckets, b.buckets, 1);
  if (!isDefined(buckets)) {
    return undefined;
  }
  return {
    count: a.count + b.count,
    sum: combineValues(a.sum, b.sum, (x, y) => x + y),
    min: combineValues(a.min, b.min, (x, y) => Math.min(x, y)),
    max: combineValues(a.max, b.max, (x, y) => Math.max(x, y)),
    buckets,
  };
}

export function subtractDistributions(a: Distribution, b: Distribution) {
  const buckets = combineBuckets(a.buckets, b.buckets, -1);
  if (!isDefined(buckets)) {
    return undefined;
  }
  return {
    count: a.count - b.count,
    sum: combineValues(a.sum, b.sum, (x, y) => x - y),
    min: undefined,
    max: undefined,
    buckets,
  };
}

function getIndexRange(counts: Map<number, number>) {
  if (counts.size === 0) {
    return [];
  }
  const indexes = [...counts.keys()];
  const first = Math.min(...indexes);
  return Array.from({ length: Math.max(...indexes) - first + 1 }, (_, i) => first + i);
}

export function limitBuckets(distribution: Distribution, maxBuckets: number) {
  let { buckets } = distribution;

  while (
    buckets.kind === "exponential" &&
    getIndexRange(buckets.positive).length + getIndexRange(buckets.negative).length > maxBuckets
  ) {
    buckets = toScale(buckets, buckets.scale - 1);
  }
  return { ...distribution, buckets };
}

export function toBuckets({ buckets }: Distribution) {
  if (buckets.kind === "explicit") {
    return buckets.counts.map((count, i) => ({
      lower: buckets.bounds[i - 1] ?? -Infinity,
      upper: buckets.bounds[i] ?? Infinity,
      count,
    }));
  }
  const base = 2 ** (2 ** -buckets.scale);
  return [
    ...getIndexRange(buckets.negative)
      .toReversed()
      .map((index) => ({
        lower: -(base ** (index + 1)),
        upper: -(base ** index),
        count: buckets.negative.get(index) ?? 0,
      })),
    { lower: -buckets.zeroThreshold, upper: buckets.zeroThreshold, count: buckets.zeroCount },
    ...getIndexRange(buckets.positive).map((index) => ({
      lower: base ** index,
      upper: base ** (index + 1),
      count: buckets.positive.get(index) ?? 0,
    })),
  ];
}

export function getQuantile(distribution: Distribution, quantile: number) {
  const buckets = toBuckets(distribution);
  const total = buckets.reduce((acc, bucket) => acc + bucket.count, 0);
  if (total <= 0) {
    return undefined;
  }

  const min = distribution.min ?? -Infinity;
  const max = distribution.max ?? Infinity;
  const rank = quantile * total;
  let countBelow = 0;

  for (const bucket of buckets) {
    if (bucket.count > 0 && countBelow + bucket.count >= rank) {
      const lower = Math.max(bucket.lower, min);
      const upper = Math.min(bucket.upper, max);
      if (!Number.isFinite(lower)) {
        return Number.isFinite(upper) ? upper : undefined;
      }
      if (!Number.isFinite(upper)) {
        return lower;
      }
      return lower + (upper - lower) * ((rank - countBelow) / bucket.count);
    }
    countBelow += bucket.count;
  }

  return undefined;
}
