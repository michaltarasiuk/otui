import type { TimeBucket, TimeRange } from "#telemetry/timeBuckets.ts";
import { isDefined } from "#utils/isDefined.ts";
import type { Direction } from "#utils/list.ts";
import { clamp } from "#utils/number.ts";

const LOWER_BLOCKS = "▁▂▃▄▅▆▇█";
const EIGHTHS_PER_CELL = LOWER_BLOCKS.length;

type Segment = "ok" | "error";

export interface BarCell {
  glyph: string;
  foreground?: Segment;
  background?: Segment;
}

export function overlaps(a: TimeRange, b: TimeRange) {
  return a.from < b.to && b.from < a.to;
}

export function stepSelection(
  filled: TimeRange[],
  selected: TimeRange | undefined,
  direction: Direction,
) {
  let next: TimeRange | undefined;
  if (!isDefined(selected)) {
    next = filled.at(-1);
  } else if (direction === 1) {
    next = filled.find((range) => range.from >= selected.to);
  } else {
    next = filled.findLast((range) => range.to <= selected.from);
  }
  return isDefined(next) ? { from: next.from, to: next.to } : selected;
}

function barHeight(count: number, maxCount: number, maxEighths: number) {
  return count === 0 ? 0 : Math.max(1, Math.round((count / maxCount) * maxEighths));
}

function barCell(row: number, totalEighths: number, errorEighths: number): BarCell {
  const cellBottom = row * EIGHTHS_PER_CELL;
  const cellEighths = Math.min(totalEighths - cellBottom, EIGHTHS_PER_CELL);
  if (cellEighths <= 0) {
    return { glyph: " ", foreground: undefined, background: undefined };
  }

  const cellErrorEighths = clamp(errorEighths - cellBottom, 0, EIGHTHS_PER_CELL);
  const glyph = LOWER_BLOCKS[cellEighths - 1] ?? " ";

  if (cellEighths < EIGHTHS_PER_CELL) {
    return { glyph, foreground: cellErrorEighths > 0 ? "error" : "ok", background: undefined };
  }
  if (cellErrorEighths === 0) {
    return { glyph, foreground: "ok", background: undefined };
  }
  if (cellErrorEighths === EIGHTHS_PER_CELL) {
    return { glyph, foreground: "error", background: undefined };
  }
  return {
    glyph: LOWER_BLOCKS[cellErrorEighths - 1] ?? " ",
    foreground: "error",
    background: "ok",
  };
}

export function barRows(columns: TimeBucket[], height: number) {
  const maxCount = Math.max(...columns.map(({ count }) => count));
  const maxEighths = height * EIGHTHS_PER_CELL;
  const bars = columns.map((column) => {
    const totalEighths = barHeight(column.count, maxCount, maxEighths);
    const errorEighths = Math.min(totalEighths, barHeight(column.errorCount, maxCount, maxEighths));
    return { column, totalEighths, errorEighths };
  });

  return Array.from({ length: height }, (_, fromTop) =>
    bars.map(({ column, totalEighths, errorEighths }) => ({
      column,
      cell: barCell(height - 1 - fromTop, totalEighths, errorEighths),
    })),
  );
}
