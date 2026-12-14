import { expect, test } from "bun:test";

import { cursorAtKey, cursorIndex, jumpCursor, moveCursor } from "./cursor.ts";

const LIST = { items: ["a", "b", "c", "d"], keyOf: (item: string) => item };
const EMPTY = { items: [], keyOf: (item: string) => item };

test("cursorIndex follows the key wherever the item is", () => {
  expect(cursorIndex(LIST, { key: "c", index: 0 })).toBe(2);
});

test("cursorIndex falls back to the remembered index when the key is gone", () => {
  expect(cursorIndex(LIST, { key: "x", index: 1 })).toBe(1);
  expect(cursorIndex(LIST, { key: "x", index: 10 })).toBe(3);
  expect(cursorIndex(LIST, { key: undefined, index: 0 })).toBe(0);
});

test("cursorIndex gives undefined when there are no items", () => {
  expect(cursorIndex(EMPTY, { key: "a", index: 0 })).toBeUndefined();
});

test("moveCursor moves by the offset and stops at the ends", () => {
  expect(moveCursor(LIST, { key: "b", index: 1 }, 1)).toEqual({ key: "c", index: 2 });
  expect(moveCursor(LIST, { key: "b", index: 1 }, -5)).toEqual({ key: "a", index: 0 });
  expect(moveCursor(LIST, { key: "b", index: 1 }, 5)).toEqual({ key: "d", index: 3 });
});

test("moveCursor keeps the cursor when there are no items", () => {
  const cursor = { key: "a", index: 0 };

  expect(moveCursor(EMPTY, cursor, 1)).toBe(cursor);
});

test("jumpCursor goes to the next match in the step's direction, wrapping around", () => {
  expect(jumpCursor(LIST, { key: "b", index: 1 }, 1, (item) => item === "a")).toEqual({
    key: "a",
    index: 0,
  });
  expect(jumpCursor(LIST, { key: "b", index: 1 }, -1, (item) => item === "d")).toEqual({
    key: "d",
    index: 3,
  });
});

test("jumpCursor keeps the cursor when nothing matches", () => {
  const cursor = { key: "b", index: 1 };

  expect(jumpCursor(LIST, cursor, 1, () => false)).toBe(cursor);
});

test("cursorAtKey points at the key and keeps the index while the key is missing", () => {
  expect(cursorAtKey(LIST, { key: "a", index: 0 }, "c")).toEqual({ key: "c", index: 2 });
  expect(cursorAtKey(LIST, { key: "a", index: 1 }, "x")).toEqual({ key: "x", index: 1 });
});
