import { expect, test } from "bun:test";

import { getNextRange } from "./useTimeRange.ts";

function createRange(from: number, to: number) {
  return { from, to };
}

test("selects the last filled range first, then steps to the nearest one", () => {
  const ranges = [createRange(0, 1), createRange(2, 3), createRange(3, 4)];

  expect(getNextRange(ranges, undefined, 1)).toEqual({ from: 3, to: 4 });
  expect(getNextRange(ranges, undefined, -1)).toEqual({ from: 3, to: 4 });
  expect(getNextRange(ranges, { from: 3, to: 4 }, -1)).toEqual({ from: 2, to: 3 });
  expect(getNextRange(ranges, { from: 2, to: 3 }, -1)).toEqual({ from: 0, to: 1 });
  expect(getNextRange(ranges, { from: 0, to: 1 }, 1)).toEqual({ from: 2, to: 3 });
});

test("stays on the first or last filled range at either end", () => {
  const ranges = [createRange(0, 1), createRange(1, 2)];

  expect(getNextRange(ranges, { from: 0, to: 1 }, -1)).toEqual({ from: 0, to: 1 });
  expect(getNextRange(ranges, { from: 1, to: 2 }, 1)).toEqual({ from: 1, to: 2 });
});

test("steps from an empty selection to the nearest range on either side", () => {
  const ranges = [createRange(0, 1), createRange(5, 6)];
  const emptyRange = createRange(2, 3);

  expect(getNextRange(ranges, emptyRange, 1)).toEqual({ from: 5, to: 6 });
  expect(getNextRange(ranges, emptyRange, -1)).toEqual({ from: 0, to: 1 });
});

test("selects nothing when no range is filled", () => {
  expect(getNextRange([], undefined, 1)).toBeUndefined();
  expect(getNextRange([], { from: 4, to: 5 }, 1)).toEqual({ from: 4, to: 5 });
});

test("selects only the range, not the counts of the column it came from", () => {
  const column = { from: 0, to: 1, count: 7, errorCount: 2 };

  expect(getNextRange([column], undefined, 1)).toEqual({ from: 0, to: 1 });
});
