import { expect, test } from "bun:test";

import { chartDotsRe } from "#testing/frame.ts";
import { render } from "#testing/render.tsx";
import { toHex } from "#testing/styledFrame.ts";

import { LineChart } from "./LineChart.tsx";

interface ChartLine {
  color: string;
  values: (number | undefined)[];
}

async function renderChart(
  lines: ChartLine[],
  { maxGap = 1, includeZero = false, formatValue = (value: number) => value.toFixed(1) } = {},
) {
  const screen = await render(
    <LineChart
      height={2}
      includeZero={includeZero}
      startLabel="start"
      endLabel="end"
      formatValue={formatValue}
      getLines={(slotCount) => ({
        lines: lines.map(({ color, values }) => ({ color, values: values.slice(0, slotCount) })),
        maxGap,
      })}
    />,
    { width: 20, height: 4 },
  );
  const frame = await screen.waitFor(
    (frame) => frame.hasChart || frame.text.includes("Not enough data"),
  );
  return { ...screen, frame, rows: frame.text.split("\n").map((line) => line.trimEnd()) };
}

function createLine(values: (number | undefined)[]) {
  return { color: "#FF0000", values };
}

const SLOT_COUNT = 20;

const valuesWithGap = [1, 1, 1, 1, ...Array<undefined>(8).fill(undefined), 3, 3, 3, 3];

test("draws a line in braille between labels for its highest and lowest values", async () => {
  const chart = await renderChart([
    createLine(Array.from({ length: SLOT_COUNT }, (_, slot) => slot)),
  ]);

  expect(chart.rows.slice(0, 3)).toEqual([
    "     19.0      ⣀⣠⠴⠒⠋",
    "      0.0 ⣀⡤⠴⠚⠉⠁",
    "          start  end",
  ]);
});

test("breaks the line where values are missing for more than the max gap", async () => {
  const chart = await renderChart([createLine(valuesWithGap)], { maxGap: 2, includeZero: true });

  expect(chart.rows.slice(0, 2)).toEqual(["      3.0       ⠉⠉", "      0.0 ⠒⠒"]);
});

test("joins the line across missing values within the max gap", async () => {
  const chart = await renderChart([createLine(valuesWithGap)], { maxGap: 10, includeZero: true });

  expect(chart.rows.slice(0, 2)).toEqual(["      3.0    ⣀⡤⠖⠋⠉", "      0.0 ⠒⠒⠋⠁"]);
});

test("widens the label column to fit a long label", async () => {
  const chart = await renderChart([createLine([0, 30, 60, 92.4])], {
    formatValue(value) {
      return `${value.toFixed(1)} KiB/s`;
    },
  });

  expect(chart.rows.slice(0, 3)).toEqual([
    "92.4 KiB/s  ⡼",
    " 0.0 KiB/s ⣰⠃",
    "           start end",
  ]);
});

test("pads the range around a flat line", async () => {
  const chart = await renderChart([createLine(Array.from({ length: SLOT_COUNT }, () => 4))]);

  expect(chart.rows.slice(0, 2)).toEqual(["      6.0", "      2.0 ⠉⠉⠉⠉⠉⠉⠉⠉⠉⠉"]);
});

test("keeps a flat line at zero on the bottom when zero is included", async () => {
  const chart = await renderChart([createLine(Array.from({ length: SLOT_COUNT }, () => 0))], {
    includeZero: true,
  });

  expect(chart.rows.slice(0, 2)).toEqual(["      1.0", "      0.0 ⣀⣀⣀⣀⣀⣀⣀⣀⣀⣀"]);
});

test("says when there is nothing to plot yet", async () => {
  const chart = await renderChart([
    createLine(Array.from({ length: SLOT_COUNT }, () => undefined)),
  ]);

  expect(chart.frame.lines.join(" ")).toContain("Not enough data points to plot yet");
});

test("colors each line's dots", async () => {
  const chart = await renderChart([
    { color: "#FF0000", values: [9, 9, 9, 9] },
    {
      color: "#0000FF",
      values: [undefined, undefined, undefined, undefined, undefined, undefined, 0, 0, 0, 0],
    },
  ]);

  const dotColors = (await chart.captureStyles()).lines
    .flatMap(({ spans }) => spans.filter((span) => chartDotsRe.test(span.text)))
    .map((span) => toHex(span.fg));

  expect(dotColors).toEqual(["#FF0000", "#0000FF"]);
});
