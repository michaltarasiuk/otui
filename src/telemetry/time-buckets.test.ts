import { expect, test } from "bun:test";

import { NOON_MS } from "#testing/clock.ts";

import { bucketStart } from "./time-buckets.ts";

test("starts a bucket at the last multiple of its width", () => {
  expect(bucketStart(NOON_MS)).toBe(NOON_MS);
  expect(bucketStart(NOON_MS + 9_999)).toBe(NOON_MS);
  expect(bucketStart(NOON_MS + 10_000)).toBe(NOON_MS + 10_000);
});
