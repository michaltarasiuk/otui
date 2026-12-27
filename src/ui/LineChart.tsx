import type { ColorInput } from "@opentui/core";

import { useAvailableSize } from "#ui/AvailableSizeContext.tsx";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";

const DOT_COLUMNS = 2;
const DOT_ROWS = 4;
const EMPTY_CHAR_CODE = 0x2800;
const DOT_BITS = [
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

function getValueRange(lines: ChartLine[], includeZero: boolean): ValueRange | undefined {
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

function getDotRow(value: number, { low, high }: ValueRange, dotRowCount: number) {
  return Math.round(((high - value) / (high - low)) * (dotRowCount - 1));
}

function setDot(cells: Cell[][], x: number, y: number, color: ColorInput) {
  const cell = cells[Math.floor(y / DOT_ROWS)]?.[Math.floor(x / DOT_COLUMNS)];
  if (isDefined(cell)) {
    cell.bits |= DOT_BITS[y % DOT_ROWS]![x % DOT_COLUMNS]!;
    cell.color = color;
  }
}

function drawLine(
  cells: Cell[][],
  { color, values }: ChartLine,
  maxGap: number,
  range: ValueRange,
) {
  const dotRowCount = cells.length * DOT_ROWS;
  let prevDot: { x: number; y: number } | undefined;
  for (const [x, value] of values.entries()) {
    if (!isDefined(value)) {
      continue;
    }
    const y = getDotRow(value, range, dotRowCount);
    if (!isDefined(prevDot) || x - prevDot.x > maxGap) {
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

function drawLines(
  lines: ChartLine[],
  columns: number,
  rows: number,
  maxGap: number,
  range: ValueRange,
) {
  const cells: Cell[][] = Array.from({ length: rows }, () =>
    Array.from({ length: columns }, () => ({ bits: 0, color: undefined })),
  );
  for (const line of lines) {
    drawLine(cells, line, maxGap, range);
  }
  return cells;
}

function groupByColor(row: Cell[]) {
  const parts: { color: ColorInput | undefined; text: string }[] = [];

  for (const { bits, color } of row) {
    const char = bits === 0 ? " " : String.fromCharCode(EMPTY_CHAR_CODE + bits);
    const lastPart = parts.at(-1);
    if (isDefined(lastPart) && lastPart.color === color) {
      lastPart.text += char;
    } else {
      parts.push({ color, text: char });
    }
  }

  return parts;
}

type GetLines = (slotCount: number) => { lines: ChartLine[]; maxGap: number };

function createPlot(width: number, labelWidth: number, includeZero: boolean, getLines: GetLines) {
  const columns = Math.max(0, width - labelWidth - 1);
  const { lines, maxGap } = getLines(columns * DOT_COLUMNS);
  return { labelWidth, columns, lines, maxGap, range: getValueRange(lines, includeZero) };
}

function getMaxLabelWidth(range: ValueRange | undefined, formatValue: (value: number) => string) {
  if (!isDefined(range)) {
    return MIN_LABEL_WIDTH;
  }
  const labels = [formatValue(range.high), formatValue(range.low)];
  return Math.max(MIN_LABEL_WIDTH, ...labels.map((label) => Bun.stringWidth(label)));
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
  const labelWidth = getMaxLabelWidth(narrowPlot.range, formatValue);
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

interface PlotProps {
  plot: ReturnType<typeof createPlot>;
  height: number;
  formatValue: (value: number) => string;
}

function Plot({ plot, height, formatValue }: PlotProps) {
  const { labelWidth, columns, lines, maxGap, range } = plot;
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
  return drawLines(lines, columns, height, maxGap, range).map((row, i) => (
    <box key={i} flexDirection="row" gap={1}>
      <text
        width={labelWidth}
        flexShrink={0}
        fg={THEME.textMuted}
        textAlign="right"
        wrapMode="none"
        truncate
      >
        {i === 0 && formatValue(range.high)}
        {i === lastRow && formatValue(range.low)}
      </text>
      <text wrapMode="none">
        {groupByColor(row).map((part, j) => (
          <span key={j} fg={part.color ?? THEME.textMuted}>
            {part.text}
          </span>
        ))}
      </text>
    </box>
  ));
}
