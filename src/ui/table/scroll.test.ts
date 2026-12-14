import { expect, test } from "bun:test";

import { scrollIndicatorLine, scrollTo } from "./scroll.ts";

test("scrollTo keeps the selected row in the middle as it moves", () => {
  expect(scrollTo({ top: 0, index: 2 }, 3, 5, 20)).toEqual({ top: 1, index: 3 });
});

test("scrollTo stops at the start and the end of the list", () => {
  expect(scrollTo({ top: 0, index: 0 }, 1, 5, 20)).toEqual({ top: 0, index: 1 });
  expect(scrollTo({ top: 0, index: 0 }, 19, 5, 20)).toEqual({ top: 15, index: 19 });
});

test("scrollTo keeps the rows in place while the selection stays", () => {
  expect(scrollTo({ top: 0, index: 2 }, 2, 5, 20)).toEqual({ top: 0, index: 2 });
});

test("scrollTo shows as many rows as fit after the space grows", () => {
  expect(scrollTo({ top: 15, index: 19 }, 19, 8, 20)).toEqual({ top: 12, index: 19 });
});

test("scrollIndicatorLine places the indicator by how far the list has scrolled", () => {
  expect(scrollIndicatorLine(0, 5, 20)).toBe(0);
  expect(scrollIndicatorLine(15, 5, 20)).toBe(4);
  expect(scrollIndicatorLine(0, 5, 5)).toBe(0);
});
