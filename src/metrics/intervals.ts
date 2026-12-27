import { isDefined } from "#utils/isDefined.ts";
import { SECOND_MS } from "#utils/time.ts";

import { type Distribution, hasNegativeCounts, subtractDistributions } from "./distribution.ts";
import { isDelta, type Metric } from "./metric.ts";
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

function sameStart(a: TimedPoint, b: TimedPoint) {
  return a.start_time === b.start_time;
}

function intervalsOf<T extends TimedPoint, U>(
  points: T[],
  delta: boolean,
  ownValue: (point: T) => U,
  increaseSince: (point: T, prevPoint: T) => U | undefined,
) {
  const intervals: Interval<U>[] = [];

  for (const [i, point] of points.entries()) {
    const prevPoint = points[i - 1];
    const end = point.time;
    if (!delta) {
      if (!isDefined(prevPoint)) {
        continue;
      }
      const increase = sameStart(point, prevPoint) ? increaseSince(point, prevPoint) : undefined;
      if (isDefined(increase)) {
        intervals.push({ start: prevPoint.time, end, value: increase });
        continue;
      }
    }
    const start = Math.max(point.start_time ?? -Infinity, prevPoint?.time ?? -Infinity);
    if (Number.isFinite(start) && start < end) {
      intervals.push({ start, end, value: ownValue(point) });
    }
  }

  return intervals;
}

export function counterIntervals(points: NumberPoint[], delta: boolean) {
  return intervalsOf(
    points,
    delta,
    (point) => point.value,
    (point, prevPoint) =>
      point.value >= prevPoint.value ? point.value - prevPoint.value : undefined,
  );
}

export function distributionIntervals(points: DistributionPoint[], delta: boolean) {
  return intervalsOf<DistributionPoint, Distribution>(
    points,
    delta,
    (point) => point.distribution,
    (point, prevPoint) => {
      const increase = subtractDistributions(point.distribution, prevPoint.distribution);
      return !isDefined(increase) || hasNegativeCounts(increase) ? undefined : increase;
    },
  );
}

export function perSecond(interval: Interval<number>) {
  return (interval.value * SECOND_MS) / (interval.end - interval.start);
}

export function latestRate(metric: Metric, points: NumberPoint[]) {
  const latest = counterIntervals(points, isDelta(metric)).at(-1);
  return isDefined(latest) ? perSecond(latest) : undefined;
}
