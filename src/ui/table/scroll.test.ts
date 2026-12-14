import { expect, test } from "bun:test";

import { getScrollIndicatorIndex } from "./scroll.ts";

test("getScrollIndicatorIndex places the indicator by how far the list has scrolled", () => {
  expect(getScrollIndicatorIndex(0, 5, 20)).toBe(0);
  expect(getScrollIndicatorIndex(15, 5, 20)).toBe(4);
  expect(getScrollIndicatorIndex(0, 5, 5)).toBe(0);
});
