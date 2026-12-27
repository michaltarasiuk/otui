import { expect, test } from "bun:test";

import { getSearchPattern } from "./searchPattern.ts";

test("escapes like wildcards and the escape character", () => {
  expect(getSearchPattern("100%")).toBe("%100\\%%");
  expect(getSearchPattern("value_a")).toBe("%value\\_a%");
  expect(getSearchPattern("value\\a")).toBe("%value\\\\a%");
});
