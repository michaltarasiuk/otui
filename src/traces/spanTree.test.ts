import { expect, test } from "bun:test";

import type { Span } from "./span.ts";
import {
  getParentIds,
  getCriticalSpanIds,
  getNestedCount,
  getHiddenCounts,
  getSelfTimes,
  getVisibleSpans,
} from "./spanTree.ts";

function createSpan(
  span_id: string,
  parent_span_id: string | null,
  depth: number,
  offset_ms: number,
  duration_ms: number,
): Span {
  return {
    span_id,
    parent_span_id,
    depth,
    offset_ms,
    duration_ms,
    service_name: null,
    name: span_id,
    kind: "internal",
    is_error: false,
    status_message: null,
    start_time: offset_ms,
  };
}

const SPANS = [
  createSpan("root", null, 0, 0, 100),
  createSpan("a", "root", 1, 0, 60),
  createSpan("a1", "a", 2, 10, 20),
  createSpan("b", "root", 1, 70, 30),
];

function getIds(spans: Span[]) {
  return spans.map((span) => span.span_id);
}

test("counts every span nested under a span", () => {
  const [root, a, , b] = SPANS;

  expect(getNestedCount(SPANS, root!)).toBe(3);
  expect(getNestedCount(SPANS, a!)).toBe(1);
  expect(getNestedCount(SPANS, b!)).toBe(0);
});

test("counts the spans hidden under each folded span", () => {
  const foldedSpanIds = new Set(["a", "b"]);

  expect(getHiddenCounts(SPANS, foldedSpanIds)).toEqual(
    new Map([
      ["a", 1],
      ["b", 0],
    ]),
  );
});

test("hides the spans under each folded span", () => {
  expect(getIds(getVisibleSpans(SPANS, new Set()))).toEqual(["root", "a", "a1", "b"]);
  expect(getIds(getVisibleSpans(SPANS, new Set(["a"])))).toEqual(["root", "a", "b"]);
  expect(getIds(getVisibleSpans(SPANS, new Set(["root"])))).toEqual(["root"]);
});

test("lists a span's parents up to the root", () => {
  expect(getParentIds(SPANS, "a1")).toEqual(["a", "root"]);
  expect(getParentIds(SPANS, "root")).toEqual([]);
});

test("follows the child that ends last, then the one before it", () => {
  expect([...getCriticalSpanIds(SPANS)].sort()).toEqual(["a", "a1", "b", "root"]);
});

test("leaves out a child that runs alongside a longer one", () => {
  const spans = [
    createSpan("root", null, 0, 0, 100),
    createSpan("slow", "root", 1, 0, 90),
    createSpan("fast", "root", 1, 10, 20),
  ];

  expect([...getCriticalSpanIds(spans)].sort()).toEqual(["root", "slow"]);
});

test("leaves each span the time none of its children cover", () => {
  const spans = [
    createSpan("root", null, 0, 0, 100),
    createSpan("a", "root", 1, 10, 40),
    createSpan("b", "root", 1, 30, 40),
    createSpan("late", "root", 1, 90, 30),
  ];

  expect(getSelfTimes(spans)).toEqual(
    new Map([
      ["root", 30],
      ["a", 40],
      ["b", 40],
      ["late", 30],
    ]),
  );
});
