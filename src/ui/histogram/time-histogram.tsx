import { TextAttributes } from "@opentui/core";

import type { TimeBucket, TimeRange } from "#telemetry/time-buckets.ts";
import { useAvailableSize } from "#ui/available-size.tsx";
import { COLUMN_GAP } from "#ui/columns.ts";
import { KEY_HINTS_HEIGHT } from "#ui/keys/key-hints.tsx";
import { PAGE_HEADER_HEIGHT } from "#ui/page-header.tsx";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/is-defined.ts";

import { barRows, overlaps } from "./bars.ts";
import { hiddenColumns, TIME_SCALE_LABEL, timeAxis, timeColumns } from "./time-columns.ts";

const HISTOGRAM_PADDING_X = 1;
export const HISTOGRAM_COLUMN_WIDTH = 2;

const HISTOGRAM_BAR_HEIGHT = 4;
const HISTOGRAM_TITLE_HEIGHT = 1;
const HISTOGRAM_AXIS_HEIGHT = 1;
export const HISTOGRAM_HEIGHT =
  HISTOGRAM_TITLE_HEIGHT + HISTOGRAM_BAR_HEIGHT + HISTOGRAM_AXIS_HEIGHT;

export function fitsHistogram(height: number, minHeightBelow: number) {
  return height >= PAGE_HEADER_HEIGHT + HISTOGRAM_HEIGHT + minHeightBelow + KEY_HINTS_HEIGHT;
}

const SEGMENT_COLORS = { ok: THEME.bar, error: THEME.textError };

function columnBackground(column: TimeBucket, selected: TimeRange | undefined) {
  return isDefined(selected) && overlaps(column, selected)
    ? THEME.backgroundSelected
    : THEME.background;
}

interface TimeHistogramProps {
  title: string;
  occupied: TimeBucket[];
  newestBucketMs: number;
  selected?: TimeRange;
}

export function TimeHistogram({ title, occupied, newestBucketMs, selected }: TimeHistogramProps) {
  const { width } = useAvailableSize();

  const columnCount = Math.max(
    0,
    Math.floor((width - 2 * HISTOGRAM_PADDING_X) / HISTOGRAM_COLUMN_WIDTH),
  );
  const columns = timeColumns(occupied, newestBucketMs, columnCount, selected);
  const hidden = hiddenColumns(occupied, columns);
  const hasErrors = columns.some((column) => column.errorCount > 0);

  function renderChart() {
    if (occupied.length === 0 || columns.length === 0) {
      return null;
    }
    return (
      <>
        <box flexDirection="row" gap={COLUMN_GAP}>
          <text fg={THEME.textMuted} attributes={TextAttributes.BOLD} flexShrink={0}>
            {title}
          </text>
          {hasErrors && (
            <text fg={THEME.textError} flexShrink={0}>
              • errors
            </text>
          )}
          <text fg={THEME.textMuted} flexShrink={0}>
            {TIME_SCALE_LABEL}
          </text>
          {hidden.earlier && (
            <text fg={THEME.text} flexShrink={0}>
              ‹ earlier
            </text>
          )}
          {hidden.later && (
            <text fg={THEME.text} flexShrink={0}>
              later ›
            </text>
          )}
        </box>
        {barRows(columns, HISTOGRAM_BAR_HEIGHT).map((row, rowIndex) => (
          <text key={rowIndex} wrapMode="none">
            {row.map(({ column, cell }) => (
              <span
                key={column.from}
                fg={isDefined(cell.foreground) ? SEGMENT_COLORS[cell.foreground] : THEME.text}
                bg={
                  isDefined(cell.background)
                    ? SEGMENT_COLORS[cell.background]
                    : columnBackground(column, selected)
                }
              >
                {cell.glyph.repeat(HISTOGRAM_COLUMN_WIDTH)}
              </span>
            ))}
          </text>
        ))}
        <text fg={THEME.textMuted} wrapMode="none">
          {timeAxis(columns, HISTOGRAM_COLUMN_WIDTH)}
        </text>
      </>
    );
  }

  return <box paddingX={HISTOGRAM_PADDING_X}>{renderChart()}</box>;
}
