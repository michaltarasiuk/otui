import type { ColorInput } from "@opentui/core";

import { useAvailableSize } from "#ui/AvailableSizeContext.tsx";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";

const BRAILLE_DOT_COLUMNS = 2;
const BRAILLE_DOT_ROWS = 4;
const BRAILLE_BLANK = 0x2800;
const BRAILLE_DOT_BITS = [
  [0x01, 0x08],
  [0x02, 0x10],
  [0x04, 0x20],
  [0x40, 0x80],
];

const MIN_LABEL_WIDTH = 9;

interface ChartLine {
  color: ColorInput;
  values: (number | undefined)[];
}

interface Cell {
  bits: number;
  color: ColorInput | undefined;
}

interface ValueRange {
  low: number;
  high: number;
}

function valueRange(lines: ChartLine[], includeZero: boolean): ValueRange | undefined {
  const values = lines.flatMap((line) => line.values).filter((value) => isDefined(value));
  if (values.length === 0) {
    return undefined;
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

function dotRow(value: number, { low, high }: ValueRange, dotRowCount: number) {
  return Math.round(((high - value) / (high - low)) * (dotRowCount - 1));
}

function setDot(cells: Cell[][], x: number, y: number, color: ColorInput) {
  const cell = cells[Math.floor(y / BRAILLE_DOT_ROWS)]?.[Math.floor(x / BRAILLE_DOT_COLUMNS)];
  if (isDefined(cell)) {
    cell.bits |= BRAILLE_DOT_BITS[y % BRAILLE_DOT_ROWS]![x % BRAILLE_DOT_COLUMNS]!;
    cell.color = color;
  }
}

function drawLine(
  cells: Cell[][],
  { color, values }: ChartLine,
  gapSlots: number,
  range: ValueRange,
) {
  const dotRowCount = cells.length * BRAILLE_DOT_ROWS;
  let prevDot: { x: number; y: number } | undefined;
  for (const [x, value] of values.entries()) {
    if (!isDefined(value)) {
      continue;
    }
    const y = dotRow(value, range, dotRowCount);
    if (!isDefined(prevDot) || x - prevDot.x > gapSlots) {
      setDot(cells, x, y, color);
    } else {
      let lastY = prevDot.y;
      for (let stepX = prevDot.x + 1; stepX <= x; stepX++) {
        const stepY = Math.round(
          prevDot.y + ((y - prevDot.y) * (stepX - prevDot.x)) / (x - prevDot.x),
        );
        for (let fillY = Math.min(lastY, stepY); fillY <= Math.max(lastY, stepY); fillY++) {
          setDot(cells, stepX, fillY, color);
        }
        lastY = stepY;
      }
    }
    prevDot = { x, y };
  }
}

function plotCells(
  lines: ChartLine[],
  columns: number,
  rows: number,
  gapSlots: number,
  range: ValueRange,
) {
  const cells: Cell[][] = Array.from({ length: rows }, () =>
    Array.from({ length: columns }, () => ({ bits: 0, color: undefined })),
  );
  for (const line of lines) {
    drawLine(cells, line, gapSlots, range);
  }
  return cells;
}

function groupByColor(row: Cell[]) {
  const runs: { color: ColorInput | undefined; text: string }[] = [];

  for (const { bits, color } of row) {
    const char = bits === 0 ? " " : String.fromCharCode(BRAILLE_BLANK + bits);
    const lastRun = runs.at(-1);
    if (isDefined(lastRun) && lastRun.color === color) {
      lastRun.text += char;
    } else {
      runs.push({ color, text: char });
    }
  }

  return runs;
}

type GetLines = (slotCount: number) => { lines: ChartLine[]; gapSlots: number };

function createPlot(width: number, labelWidth: number, includeZero: boolean, getLines: GetLines) {
  const columns = Math.max(0, width - labelWidth - 1);
  const { lines, gapSlots } = getLines(columns * BRAILLE_DOT_COLUMNS);
  return { labelWidth, columns, lines, gapSlots, range: valueRange(lines, includeZero) };
}

function widestLabelWidth(range: ValueRange | undefined, formatValue: (value: number) => string) {
  if (!isDefined(range)) {
    return MIN_LABEL_WIDTH;
  }
  const labels = [formatValue(range.high), formatValue(range.low)];
  return Math.max(MIN_LABEL_WIDTH, ...labels.map((label) => Bun.stringWidth(label)));
}

interface PlotProps {
  plot: ReturnType<typeof createPlot>;
  height: number;
  formatValue: (value: number) => string;
}

function Plot({ plot, height, formatValue }: PlotProps) {
  const { labelWidth, columns, lines, gapSlots, range } = plot;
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
    <box key={rowIndex} flexDirection="row" gap={1}>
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
        {groupByColor(row).map((run, runIndex) => (
          <span key={runIndex} fg={run.color ?? THEME.textMuted}>
            {run.text}
          </span>
        ))}
      </text>
    </box>
  ));
}

interface LineChartProps {
  height: number;
  includeZero: boolean;
  startLabel: string;
  endLabel: string;
  formatValue: (value: number) => string;
  getLines: GetLines;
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

  const narrowPlot = createPlot(width, MIN_LABEL_WIDTH, includeZero, getLines);
  const labelWidth = widestLabelWidth(narrowPlot.range, formatValue);
  const plot =
    labelWidth === MIN_LABEL_WIDTH
      ? narrowPlot
      : createPlot(width, labelWidth, includeZero, getLines);

  return (
    <box>
      <box height={height}>
        <Plot plot={plot} height={height} formatValue={formatValue} />
      </box>
      <box flexDirection="row" justifyContent="space-between" paddingLeft={labelWidth + 1}>
        <text fg={THEME.textMuted}>{startLabel}</text>
        <text fg={THEME.textMuted}>{endLabel}</text>
      </box>
    </box>
  );
}
