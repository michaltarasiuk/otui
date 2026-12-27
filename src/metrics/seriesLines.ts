import { isDefined } from "#utils/isDefined.ts";
import { SECOND_MS } from "#utils/time.ts";

import { addDistributions, type Distribution, quantile } from "./distribution.ts";
import type { Interval } from "./intervals.ts";

export const MISSED_EXPORTS_BEFORE_GAP = 3;

export interface ChartWindow {
  start: number;
  end: number;
  slotCount: number;
}

function slotOf(time: number, { start, end, slotCount }: ChartWindow) {
  if (time < start || time > end) {
    return undefined;
  }
  return Math.min(slotCount - 1, Math.floor(((time - start) / (end - start)) * slotCount));
}

function emptySlots<T>({ slotCount }: ChartWindow, value: T) {
  return Array.from({ length: slotCount }, () => value);
}

export function meanLine(samples: { time: number; value: number }[], window: ChartWindow) {
  const sums = emptySlots(window, 0);
  const counts = emptySlots(window, 0);

  for (const { time, value } of samples) {
    const slot = slotOf(time, window);
    if (isDefined(slot)) {
      sums[slot]! += value;
      counts[slot]!++;
    }
  }

  return sums.map((sum, slot) => (counts[slot]! > 0 ? sum / counts[slot]! : undefined));
}

export function rateLine(intervals: Interval<number>[], window: ChartWindow) {
  const increases = emptySlots(window, 0);
  const seconds = emptySlots(window, 0);

  for (const { start, end, value } of intervals) {
    const slot = slotOf(end, window);
    if (isDefined(slot)) {
      increases[slot]! += value;
      seconds[slot]! += (end - start) / SECOND_MS;
    }
  }

  return increases.map((increase, slot) =>
    seconds[slot]! > 0 ? increase / seconds[slot]! : undefined,
  );
}

export function quantileLines(
  intervals: Interval<Distribution>[],
  quantiles: readonly number[],
  window: ChartWindow,
) {
  const distributions = emptySlots<Distribution | undefined>(window, undefined);

  for (const { end, value } of intervals) {
    const slot = slotOf(end, window);
    if (isDefined(slot)) {
      const current = distributions[slot];
      distributions[slot] = isDefined(current)
        ? (addDistributions(current, value) ?? current)
        : value;
    }
  }

  return quantiles.map((q) =>
    distributions.map((distribution) =>
      isDefined(distribution) ? quantile(distribution, q) : undefined,
    ),
  );
}

export function gapSlots(times: number[], { start, end, slotCount }: ChartWindow) {
  const spacings = times
    .slice(1)
    .map((time, i) => time - times[i]!)
    .sort((a, b) => a - b);
  const medianSpacing = spacings[Math.floor(spacings.length / 2)] ?? 0;
  const slotDuration = (end - start) / slotCount;
  return Math.max(1, Math.ceil((MISSED_EXPORTS_BEFORE_GAP * medianSpacing) / slotDuration));
}
