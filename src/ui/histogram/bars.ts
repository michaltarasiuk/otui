import type { TimeBucket, TimeRange } from "#telemetry/timeBuckets.ts";
import { isDefined } from "#utils/isDefined.ts";
import type { Direction } from "#utils/list.ts";
import { clamp } from "#utils/number.ts";

const BAR_CHARS = "▁▂▃▄▅▆▇█";
const CELL_HEIGHT = BAR_CHARS.length;

type Segment = "ok" | "error";

export interface BarCell {
  char: string;
  foreground?: Segment;
  background?: Segment;
}

export function isOverlapping(a: TimeRange, b: TimeRange) {
  return a.from < b.to && b.from < a.to;
}

export function moveSelection(
  ranges: TimeRange[],
  selected: TimeRange | undefined,
  direction: Direction,
) {
  let next: TimeRange | undefined;
  if (!isDefined(selected)) {
    next = ranges.at(-1);
  } else if (direction === 1) {
    next = ranges.find((range) => range.from >= selected.to);
  } else {
    next = ranges.findLast((range) => range.to <= selected.from);
  }
  return isDefined(next) ? { from: next.from, to: next.to } : selected;
}

function getBarHeight(count: number, maxCount: number, maxHeight: number) {
  return count === 0 ? 0 : Math.max(1, Math.round((count / maxCount) * maxHeight));
}

function getBarCell(row: number, totalHeight: number, errorHeight: number): BarCell {
  const cellBottom = row * CELL_HEIGHT;
  const cellHeight = Math.min(totalHeight - cellBottom, CELL_HEIGHT);
  if (cellHeight <= 0) {
    return { char: " ", foreground: undefined, background: undefined };
  }

  const cellErrorHeight = clamp(errorHeight - cellBottom, 0, CELL_HEIGHT);
  const char = BAR_CHARS[cellHeight - 1] ?? " ";

  if (cellHeight < CELL_HEIGHT) {
    return { char, foreground: cellErrorHeight > 0 ? "error" : "ok", background: undefined };
  }
  if (cellErrorHeight === 0) {
    return { char, foreground: "ok", background: undefined };
  }
  if (cellErrorHeight === CELL_HEIGHT) {
    return { char, foreground: "error", background: undefined };
  }
  return { char: BAR_CHARS[cellErrorHeight - 1] ?? " ", foreground: "error", background: "ok" };
}

export function getBarRows(columns: TimeBucket[], height: number) {
  const maxCount = Math.max(...columns.map(({ count }) => count));
  const maxHeight = height * CELL_HEIGHT;
  const bars = columns.map((column) => {
    const totalHeight = getBarHeight(column.count, maxCount, maxHeight);
    const errorHeight = Math.min(totalHeight, getBarHeight(column.errorCount, maxCount, maxHeight));
    return { column, totalHeight, errorHeight };
  });

  return Array.from({ length: height }, (_, fromTop) =>
    bars.map(({ column, totalHeight, errorHeight }) => ({
      column,
      cell: getBarCell(height - 1 - fromTop, totalHeight, errorHeight),
    })),
  );
}
