import { expect, test } from "bun:test";

import { render } from "#testing/render.tsx";
import { toOneLine } from "#utils/text.ts";

import { BucketChart } from "./BucketChart.tsx";
import {
  type Distribution,
  createExplicitBuckets,
  createExponentialBuckets,
} from "./distribution.ts";

const MAX_BAR_LENGTH = 20;
const LABEL_AND_COUNT_WIDTH = 45;

function createDistribution(buckets: Distribution["buckets"]): Distribution {
  return { count: 0, sum: undefined, min: undefined, max: undefined, buckets };
}

async function renderBars(distribution: Distribution, unit: string) {
  const screen = await render(
    <BucketChart distribution={distribution} unit={unit} color="#00FF00" />,
    { width: MAX_BAR_LENGTH + LABEL_AND_COUNT_WIDTH, height: 20 },
  );
  const frame = await screen.waitForText("■".repeat(MAX_BAR_LENGTH));
  return {
    ...screen,
    rows: frame.text
      .split("\n")
      .map((line) => line.trimEnd())
      .filter((line) => line !== ""),
  };
}

test("scales each bar to the largest bucket and drops empty buckets at the edges", async () => {
  const bars = await renderBars(
    createDistribution(createExplicitBuckets([10, 50, 100, 500], [0, 1, 4, 2, 0])),
    "ms",
  );

  expect(bars.rows).toEqual([
    "≤ 50.0ms                          ■■■■■                         1",
    "≤ 100.0ms                         ■■■■■■■■■■■■■■■■■■■■          4",
    "≤ 500.0ms                         ■■■■■■■■■■                    2",
  ]);
});

test("keeps empty buckets between others and labels the overflow bucket by its lower bound", async () => {
  const bars = await renderBars(
    createDistribution(createExplicitBuckets([10, 50], [3, 0, 6])),
    "ms",
  );

  expect(bars.rows).toEqual([
    "≤ 10.0ms                          ■■■■■■■■■■                    3",
    "≤ 50.0ms                                                        0",
    "> 50.0ms                          ■■■■■■■■■■■■■■■■■■■■          6",
  ]);
});

test("gives a nearly empty bucket at least one mark", async () => {
  const bars = await renderBars(createDistribution(createExplicitBuckets([10], [1, 1000])), "ms");

  expect(bars.rows).toEqual([
    "≤ 10.0ms                          ■                             1",
    "> 10.0ms                          ■■■■■■■■■■■■■■■■■■■■      1,000",
  ]);
});

test("merges exponential buckets until no more than sixteen remain", async () => {
  const positive = Array.from({ length: 40 }, (_, i) => ({ index: i, count: 1 }));
  const buckets = createExponentialBuckets({
    scale: 3,
    zeroCount: 0,
    zeroThreshold: 0,
    positive,
    negative: [],
  });
  const bars = await renderBars(createDistribution(buckets), "");

  expect(bars.rows.map((row) => toOneLine(row.replace(/■+/, "")))).toEqual([
    "≤ 1.41 4",
    "≤ 2 4",
    "≤ 2.83 4",
    "≤ 4 4",
    "≤ 5.66 4",
    "≤ 8 4",
    "≤ 11.3 4",
    "≤ 16 4",
    "≤ 22.6 4",
    "≤ 32 4",
  ]);
});
