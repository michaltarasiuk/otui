import { expect, test } from "bun:test";

import { type BarCell, getBarRows, isOverlapping, moveSelection } from "./bars.ts";

function createRange(from: number, to: number) {
  return { from, to };
}

function getBarCells(count: number, errorCount: number, maxCount: number, height: number) {
  const columns = [
    { from: 0, to: 1, count, errorCount },
    { from: 1, to: 2, count: maxCount, errorCount: 0 },
  ];
  return getBarRows(columns, height).map(([row]) => row?.cell);
}

const EMPTY_CELL = { char: " ", foreground: undefined, background: undefined } satisfies BarCell;

function createOkCell(char: string) {
  return { char, foreground: "ok", background: undefined } satisfies BarCell;
}

function createErrorCell(char: string) {
  return { char, foreground: "error", background: undefined } satisfies BarCell;
}

test("overlaps ranges that share more than an edge", () => {
  expect(isOverlapping({ from: 1, to: 5 }, { from: 4, to: 8 })).toBe(true);
  expect(isOverlapping({ from: 1, to: 5 }, { from: 5, to: 8 })).toBe(false);
  expect(isOverlapping({ from: 1, to: 5 }, { from: 0, to: 1 })).toBe(false);
});

test("selects the last filled range first, then steps to the nearest one", () => {
  const ranges = [createRange(0, 1), createRange(2, 3), createRange(3, 4)];

  expect(moveSelection(ranges, undefined, 1)).toEqual({ from: 3, to: 4 });
  expect(moveSelection(ranges, undefined, -1)).toEqual({ from: 3, to: 4 });
  expect(moveSelection(ranges, { from: 3, to: 4 }, -1)).toEqual({ from: 2, to: 3 });
  expect(moveSelection(ranges, { from: 2, to: 3 }, -1)).toEqual({ from: 0, to: 1 });
  expect(moveSelection(ranges, { from: 0, to: 1 }, 1)).toEqual({ from: 2, to: 3 });
});

test("stays on the first or last filled range at either end", () => {
  const ranges = [createRange(0, 1), createRange(1, 2)];

  expect(moveSelection(ranges, { from: 0, to: 1 }, -1)).toEqual({ from: 0, to: 1 });
  expect(moveSelection(ranges, { from: 1, to: 2 }, 1)).toEqual({ from: 1, to: 2 });
});

test("steps from an empty selection to the nearest range on either side", () => {
  const ranges = [createRange(0, 1), createRange(5, 6)];
  const emptyRange = createRange(2, 3);

  expect(moveSelection(ranges, emptyRange, 1)).toEqual({ from: 5, to: 6 });
  expect(moveSelection(ranges, emptyRange, -1)).toEqual({ from: 0, to: 1 });
});

test("selects nothing when no range is filled", () => {
  expect(moveSelection([], undefined, 1)).toBeUndefined();
  expect(moveSelection([], { from: 4, to: 5 }, 1)).toEqual({ from: 4, to: 5 });
});

test("selects only the range, not the counts of the column it came from", () => {
  const column = { from: 0, to: 1, count: 7, errorCount: 2 };

  expect(moveSelection([column], undefined, 1)).toEqual({ from: 0, to: 1 });
});

test("scales a bar against the highest column in eighths of a cell", () => {
  expect(getBarCells(10, 0, 10, 2)).toEqual([createOkCell("█"), createOkCell("█")]);
  expect(getBarCells(5, 0, 10, 2)).toEqual([EMPTY_CELL, createOkCell("█")]);
  expect(getBarCells(3, 0, 8, 1)).toEqual([createOkCell("▃")]);
});

test("draws a column with any traces at least one eighth tall", () => {
  expect(getBarCells(1, 0, 1000, 2)).toEqual([EMPTY_CELL, createOkCell("▁")]);
});

test("stacks errors under the other traces", () => {
  expect(getBarCells(10, 5, 10, 2)).toEqual([createOkCell("█"), createErrorCell("█")]);
  expect(getBarCells(10, 10, 10, 2)).toEqual([createErrorCell("█"), createErrorCell("█")]);
});

test("splits a full cell between errors below and other traces above", () => {
  expect(getBarCells(10, 4, 10, 1)).toEqual([{ char: "▃", foreground: "error", background: "ok" }]);
});

test("colors a shared top cell as an error so a rare failure stays visible", () => {
  expect(getBarCells(4, 1, 8, 1)).toEqual([createErrorCell("▄")]);
});
