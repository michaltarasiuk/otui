import { isDefined } from "#utils/isDefined.ts";
import { SECOND_MS } from "#utils/time.ts";

import { type Distribution, hasNegativeCounts, subtractDistributions } from "./distribution.ts";
import { isDeltaMetric, type Metric } from "./metric.ts";
import type { DistributionPoint, NumberPoint } from "./series.ts";

export interface Interval<T> {
  start: number;
  end: number;
  value: T;
}

interface TimedPoint {
  time: number;
  start_time: number | null;
}

function hasSameStart(a: TimedPoint, b: TimedPoint) {
  return a.start_time === b.start_time;
}

function toIntervals<T extends TimedPoint, U>(
  points: T[],
  isDelta: boolean,
  getValue: (point: T) => U,
  getIncrease: (point: T, prevPoint: T) => U | undefined,
) {
  const intervals: Interval<U>[] = [];

  for (const [i, point] of points.entries()) {
    const prevPoint = points[i - 1];
    const end = point.time;
    if (!isDelta) {
      if (!isDefined(prevPoint)) {
        continue;
      }
      const increase = hasSameStart(point, prevPoint) ? getIncrease(point, prevPoint) : undefined;
      if (isDefined(increase)) {
        intervals.push({ start: prevPoint.time, end, value: increase });
        continue;
      }
    }
    const start = Math.max(point.start_time ?? -Infinity, prevPoint?.time ?? -Infinity);
    if (Number.isFinite(start) && start < end) {
      intervals.push({ start, end, value: getValue(point) });
    }
  }

  return intervals;
}

export function getCounterIntervals(points: NumberPoint[], isDelta: boolean) {
  return toIntervals(
    points,
    isDelta,
    (point) => point.value,
    (point, prevPoint) =>
      point.value >= prevPoint.value ? point.value - prevPoint.value : undefined,
  );
}

export function getDistributionIntervals(points: DistributionPoint[], isDelta: boolean) {
  return toIntervals<DistributionPoint, Distribution>(
    points,
    isDelta,
    (point) => point.distribution,
    (point, prevPoint) => {
      const increase = subtractDistributions(point.distribution, prevPoint.distribution);
      return !isDefined(increase) || hasNegativeCounts(increase) ? undefined : increase;
    },
  );
}

export function getRatePerSecond(interval: Interval<number>) {
  return (interval.value * SECOND_MS) / (interval.end - interval.start);
}

export function getLatestRate(metric: Metric, points: NumberPoint[]) {
  const latest = getCounterIntervals(points, isDeltaMetric(metric)).at(-1);
  return isDefined(latest) ? getRatePerSecond(latest) : undefined;
}
