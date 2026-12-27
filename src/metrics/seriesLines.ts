import { isDefined } from "#utils/isDefined.ts";
import { SECOND_MS } from "#utils/time.ts";

import { addDistributions, type Distribution, getQuantile } from "./distribution.ts";
import type { Interval } from "./intervals.ts";

export const MAX_MISSED_EXPORTS = 3;

export interface ChartWindow {
  start: number;
  end: number;
  slotCount: number;
}

function findSlot(time: number, { start, end, slotCount }: ChartWindow) {
  if (time < start || time > end) {
    return undefined;
  }
  return Math.min(slotCount - 1, Math.floor(((time - start) / (end - start)) * slotCount));
}

function createSlots<T>({ slotCount }: ChartWindow, value: T) {
  return Array.from({ length: slotCount }, () => value);
}

export function getAverageLine(samples: { time: number; value: number }[], window: ChartWindow) {
  const sums = createSlots(window, 0);
  const counts = createSlots(window, 0);

  for (const { time, value } of samples) {
    const slot = findSlot(time, window);
    if (isDefined(slot)) {
      sums[slot]! += value;
      counts[slot]!++;
    }
  }

  return sums.map((sum, slot) => (counts[slot]! > 0 ? sum / counts[slot]! : undefined));
}

export function getRateLine(intervals: Interval<number>[], window: ChartWindow) {
  const increases = createSlots(window, 0);
  const seconds = createSlots(window, 0);

  for (const { start, end, value } of intervals) {
    const slot = findSlot(end, window);
    if (isDefined(slot)) {
      increases[slot]! += value;
      seconds[slot]! += (end - start) / SECOND_MS;
    }
  }

  return increases.map((increase, slot) =>
    seconds[slot]! > 0 ? increase / seconds[slot]! : undefined,
  );
}

export function getQuantileLines(
  intervals: Interval<Distribution>[],
  quantiles: readonly number[],
  window: ChartWindow,
) {
  const distributions = createSlots<Distribution | undefined>(window, undefined);

  for (const { end, value } of intervals) {
    const slot = findSlot(end, window);
    if (isDefined(slot)) {
      const current = distributions[slot];
      distributions[slot] = isDefined(current)
        ? (addDistributions(current, value) ?? current)
        : value;
    }
  }

  return quantiles.map((quantile) =>
    distributions.map((distribution) =>
      isDefined(distribution) ? getQuantile(distribution, quantile) : undefined,
    ),
  );
}

export function getMaxGap(times: number[], { start, end, slotCount }: ChartWindow) {
  const gaps = times
    .slice(1)
    .map((time, i) => time - times[i]!)
    .sort((a, b) => a - b);
  const medianGap = gaps[Math.floor(gaps.length / 2)] ?? 0;
  const slotDuration = (end - start) / slotCount;
  return Math.max(1, Math.ceil((MAX_MISSED_EXPORTS * medianGap) / slotDuration));
}
