import type { ColorInput } from "@opentui/core";

import { useAvailableSize } from "#ui/available-size.tsx";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/is-defined.ts";

const BRAILLE_DOT_COLUMNS = 2;
const BRAILLE_DOT_ROWS = 4;
const BRAILLE_BLANK = 0x2800;
const BRAILLE_DOT_BITS = [
  [0x01, 0x08],
  [0x02, 0x10],
  [0x04, 0x20],
  [0x40, 0x80],
];

const LABEL_WIDTH = 9;
const LABEL_GAP = 1;

interface ChartLine {
  color: ColorInput;
  values: (number | null)[];
}

interface Cell {
  bits: number;
  color: ColorInput | null;
}

function valueRange(lines: ChartLine[], includeZero: boolean) {
  const values = lines.flatMap((line) => line.values).filter((value) => isDefined(value));
  if (values.length === 0) {
    return null;
  }

  const low = includeZero ? Math.min(0, ...values) : Math.min(...values);
  const high = includeZero ? Math.max(0, ...values) : Math.max(...values);
  if (low !== high) {
    return { low, high };
  }

  const padding = Math.abs(high) / 2 || 1;
  return includeZero && low === 0
    ? { low, high: padding }
    : { low: low - padding, high: high + padding };
}

function plotCells(
  lines: ChartLine[],
  columns: number,
  rows: number,
  gapSlots: number,
  { low, high }: { low: number; high: number },
) {
  const cells: Cell[][] = Array.from({ length: rows }, () =>
    Array.from({ length: columns }, () => ({ bits: 0, color: null })),
  );
  const dotRowCount = rows * BRAILLE_DOT_ROWS;

  function toDotRow(value: number) {
    return Math.round(((high - value) / (high - low)) * (dotRowCount - 1));
  }

  function setDot(x: number, y: number, color: ColorInput) {
    const cell = cells[Math.floor(y / BRAILLE_DOT_ROWS)]?.[Math.floor(x / BRAILLE_DOT_COLUMNS)];
    if (isDefined(cell)) {
      cell.bits |= BRAILLE_DOT_BITS[y % BRAILLE_DOT_ROWS]![x % BRAILLE_DOT_COLUMNS]!;
      cell.color = color;
    }
  }

  for (const { color, values } of lines) {
    let previous: { x: number; y: number } | null = null;
    for (const [x, value] of values.entries()) {
      if (!isDefined(value)) {
        continue;
      }
      const y = toDotRow(value);
      if (!isDefined(previous) || x - previous.x > gapSlots) {
        setDot(x, y, color);
      } else {
        let lastY = previous.y;
        for (let stepX = previous.x + 1; stepX <= x; stepX++) {
          const stepY = Math.round(
            previous.y + ((y - previous.y) * (stepX - previous.x)) / (x - previous.x),
          );
          for (let fillY = Math.min(lastY, stepY); fillY <= Math.max(lastY, stepY); fillY++) {
            setDot(stepX, fillY, color);
          }
          lastY = stepY;
        }
      }
      previous = { x, y };
    }
  }

  return cells;
}

function toRuns(row: Cell[]) {
  const runs: { color: ColorInput | null; text: string }[] = [];

  for (const { bits, color } of row) {
    const char = bits === 0 ? " " : String.fromCharCode(BRAILLE_BLANK + bits);
    const last = runs.at(-1);
    if (isDefined(last) && last.color === color) {
      last.text += char;
    } else {
      runs.push({ color, text: char });
    }
  }

  return runs;
}

interface LineChartProps {
  height: number;
  includeZero: boolean;
  startLabel: string;
  endLabel: string;
  formatValue: (value: number) => string;
  getLines: (slotCount: number) => { lines: ChartLine[]; gapSlots: number };
}

export function LineChart({
  height,
  includeZero,
  startLabel,
  endLabel,
  formatValue,
  getLines,
}: LineChartProps) {
  const { width } = useAvailableSize();

  function plotWithLabelWidth(labelWidth: number) {
    const columns = Math.max(0, width - labelWidth - LABEL_GAP);
    const { lines, gapSlots } = getLines(columns * BRAILLE_DOT_COLUMNS);
    return { labelWidth, columns, lines, gapSlots, range: valueRange(lines, includeZero) };
  }

  function widestLabel(range: { low: number; high: number } | null) {
    if (!isDefined(range)) {
      return LABEL_WIDTH;
    }
    const labels = [formatValue(range.high), formatValue(range.low)];
    return Math.max(LABEL_WIDTH, ...labels.map((label) => Bun.stringWidth(label)));
  }

  const narrowLabels = plotWithLabelWidth(LABEL_WIDTH);
  const labelWidth = widestLabel(narrowLabels.range);
  const plot = labelWidth === LABEL_WIDTH ? narrowLabels : plotWithLabelWidth(labelWidth);

  function renderPlot() {
    const { columns, lines, gapSlots, range } = plot;
    if (columns === 0) {
      return null;
    }
    if (!isDefined(range)) {
      return (
        <box flexGrow={1} justifyContent="center" alignItems="center">
          <text fg={THEME.textMuted}>Not enough data points to plot yet</text>
        </box>
      );
    }

    const lastRow = height - 1;
    return plotCells(lines, columns, height, gapSlots, range).map((row, rowIndex) => (
      <box key={rowIndex} flexDirection="row" gap={LABEL_GAP}>
        <text
          width={labelWidth}
          flexShrink={0}
          fg={THEME.textMuted}
          textAlign="right"
          wrapMode="none"
          truncate
        >
          {rowIndex === 0 && formatValue(range.high)}
          {rowIndex === lastRow && formatValue(range.low)}
        </text>
        <text wrapMode="none">
          {toRuns(row).map((run, runIndex) => (
            <span key={runIndex} fg={run.color ?? THEME.textMuted}>
              {run.text}
            </span>
          ))}
        </text>
      </box>
    ));
  }

  return (
    <box>
      <box height={height}>{renderPlot()}</box>
      <box flexDirection="row" justifyContent="space-between" paddingLeft={labelWidth + LABEL_GAP}>
        <text fg={THEME.textMuted}>{startLabel}</text>
        <text fg={THEME.textMuted}>{endLabel}</text>
      </box>
    </box>
  );
}
