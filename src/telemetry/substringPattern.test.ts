import { expect, test } from "bun:test";

import { substringPattern } from "./substringPattern.ts";

test("escapes like wildcards and the escape character", () => {
  expect(substringPattern("100%")).toBe("%100\\%%");
  expect(substringPattern("value_a")).toBe("%value\\_a%");
  expect(substringPattern("value\\a")).toBe("%value\\\\a%");
});
