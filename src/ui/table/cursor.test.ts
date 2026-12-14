import { expect, test } from "bun:test";

import { getCursorIndex, getMatchingCursor, getRelativeCursor } from "./cursor.ts";

const OPTIONS = { data: ["a", "b", "c", "d"], getRowId: (item: string) => item };
const EMPTY = { data: [], getRowId: (item: string) => item };

test("getCursorIndex follows the row id wherever the row is", () => {
  expect(getCursorIndex(OPTIONS, { id: "c", index: 0 })).toBe(2);
});

test("getCursorIndex falls back to the remembered index when the row is gone", () => {
  expect(getCursorIndex(OPTIONS, { id: "x", index: 1 })).toBe(1);
  expect(getCursorIndex(OPTIONS, { id: "x", index: 10 })).toBe(3);
  expect(getCursorIndex(OPTIONS, { id: undefined, index: 0 })).toBe(0);
});

test("getCursorIndex gives undefined when there are no rows", () => {
  expect(getCursorIndex(EMPTY, { id: "a", index: 0 })).toBeUndefined();
});

test("getRelativeCursor moves by the offset and stops at the ends", () => {
  expect(getRelativeCursor(OPTIONS, { id: "b", index: 1 }, 1)).toEqual({ id: "c", index: 2 });
  expect(getRelativeCursor(OPTIONS, { id: "b", index: 1 }, -5)).toEqual({ id: "a", index: 0 });
  expect(getRelativeCursor(OPTIONS, { id: "b", index: 1 }, 5)).toEqual({ id: "d", index: 3 });
});

test("getRelativeCursor keeps the cursor when there are no rows", () => {
  const cursor = { id: "a", index: 0 };

  expect(getRelativeCursor(EMPTY, cursor, 1)).toBe(cursor);
});

test("getMatchingCursor goes to the next match in the step's direction, wrapping around", () => {
  expect(getMatchingCursor(OPTIONS, { id: "b", index: 1 }, 1, (item) => item === "a")).toEqual({
    id: "a",
    index: 0,
  });
  expect(getMatchingCursor(OPTIONS, { id: "b", index: 1 }, -1, (item) => item === "d")).toEqual({
    id: "d",
    index: 3,
  });
});

test("getMatchingCursor keeps the cursor when nothing matches", () => {
  const cursor = { id: "b", index: 1 };

  expect(getMatchingCursor(OPTIONS, cursor, 1, () => false)).toBe(cursor);
});
