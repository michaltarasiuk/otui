import { TextAttributes } from "@opentui/core";

import type { TimeBucket, TimeRange } from "#telemetry/timeBuckets.ts";
import { useAvailableSize } from "#ui/AvailableSizeContext.tsx";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";

import { getBarRows, isOverlapping } from "./bars.ts";
import { getHiddenSides, TIME_SCALE_LABEL, formatTimeAxis, getTimeColumns } from "./timeColumns.ts";

export const HISTOGRAM_COLUMN_WIDTH = 2;
export const HISTOGRAM_HEIGHT = 6;

export function canFitHistogram(height: number, minHeightBelow: number) {
  return height >= HISTOGRAM_HEIGHT + minHeightBelow + 2;
}

const SEGMENT_COLORS = { ok: THEME.bar, error: THEME.textError };

function getColumnBackground(column: TimeBucket, selected: TimeRange | undefined) {
  return isDefined(selected) && isOverlapping(column, selected)
    ? THEME.backgroundSelected
    : THEME.background;
}

interface TimeHistogramProps {
  title: string;
  buckets: TimeBucket[];
  newestBucketMs: number;
  selected?: TimeRange;
}

export function TimeHistogram({ title, buckets, newestBucketMs, selected }: TimeHistogramProps) {
  const { width } = useAvailableSize();

  const columnCount = Math.max(0, Math.floor(width / HISTOGRAM_COLUMN_WIDTH));
  const columns = getTimeColumns(buckets, newestBucketMs, columnCount, selected);
  const hidden = getHiddenSides(buckets, columns);
  const hasErrors = columns.some((column) => column.errorCount > 0);

  if (buckets.length === 0 || columns.length === 0) {
    return null;
  }

  return (
    <box>
      <box height={1} flexDirection="row" flexWrap="wrap" columnGap={2} overflow="hidden">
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
      {getBarRows(columns, 4).map((row, i) => (
        <text key={i} wrapMode="none">
          {row.map(({ column, cell }) => (
            <span
              key={column.from}
              fg={isDefined(cell.foreground) ? SEGMENT_COLORS[cell.foreground] : THEME.text}
              bg={
                isDefined(cell.background)
                  ? SEGMENT_COLORS[cell.background]
                  : getColumnBackground(column, selected)
              }
            >
              {cell.char.repeat(HISTOGRAM_COLUMN_WIDTH)}
            </span>
          ))}
        </text>
      ))}
      <text fg={THEME.textMuted} wrapMode="none">
        {formatTimeAxis(columns, HISTOGRAM_COLUMN_WIDTH)}
      </text>
    </box>
  );
}
