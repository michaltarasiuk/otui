import { expect, test } from "bun:test";

import { scrollIndicatorRow } from "./scroll.ts";

test("scrollIndicatorRow places the indicator by how far the list has scrolled", () => {
  expect(scrollIndicatorRow(0, 5, 20)).toBe(0);
  expect(scrollIndicatorRow(15, 5, 20)).toBe(4);
  expect(scrollIndicatorRow(0, 5, 5)).toBe(0);
});
