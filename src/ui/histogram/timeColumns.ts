import { TIME_BUCKET_MS, type TimeBucket, type TimeRange } from "#telemetry/timeBuckets.ts";
import { formatTime } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";
import { DAY_MS, HOUR_MS, MINUTE_MS, SECOND_MS } from "#utils/time.ts";

const dayFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

const LABEL_GAP = 2;
const LABEL_WIDTHS = { minute: "00:00".length, second: "00:00:00".length };

export function isSameDay(a: number, b: number) {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

export const TIME_SCALE_LABEL = `${TIME_BUCKET_MS / SECOND_MS}s per column`;

const TICK_INTERVALS_MS = [
  SECOND_MS,
  2 * SECOND_MS,
  5 * SECOND_MS,
  10 * SECOND_MS,
  15 * SECOND_MS,
  30 * SECOND_MS,
  MINUTE_MS,
  2 * MINUTE_MS,
  5 * MINUTE_MS,
  10 * MINUTE_MS,
  15 * MINUTE_MS,
  30 * MINUTE_MS,
  HOUR_MS,
  2 * HOUR_MS,
  6 * HOUR_MS,
  12 * HOUR_MS,
  DAY_MS,
];

function clockPrecision(intervalMs: number) {
  return intervalMs < MINUTE_MS ? "second" : "minute";
}

export function timeColumns(
  filled: TimeBucket[],
  newestBucketMs: number,
  columnCount: number,
  selected: TimeRange | undefined,
) {
  const centeredEnd =
    (selected?.from ?? newestBucketMs) + Math.floor(columnCount / 2) * TIME_BUCKET_MS;
  const end = Math.min(newestBucketMs, centeredEnd);
  const start = end - (columnCount - 1) * TIME_BUCKET_MS;
  const columnsByStart = new Map(filled.map((column) => [column.from, column]));

  return Array.from({ length: columnCount }, (_, offset) => {
    const from = start + offset * TIME_BUCKET_MS;
    return (
      columnsByStart.get(from) ??
      ({ from, to: from + TIME_BUCKET_MS, count: 0, errorCount: 0 } satisfies TimeBucket)
    );
  });
}

export function hiddenColumns(filled: TimeBucket[], columns: TimeBucket[]) {
  const first = columns.at(0);
  const last = columns.at(-1);
  if (!isDefined(first) || !isDefined(last)) {
    return { earlier: false, later: false };
  }

  return {
    earlier: filled.some((column) => column.to <= first.from),
    later: filled.some((column) => column.from >= last.to),
  };
}

export function timeRangeLabel({ from, to }: TimeRange, nowMs = Date.now()) {
  const precision = clockPrecision(to - from);
  const time = `${formatTime(from, precision)}–${formatTime(to, precision)}`;
  return isSameDay(from, nowMs) ? time : `${dayFormatter.format(from)} ${time}`;
}

function tickInterval(columnWidth: number) {
  return (
    TICK_INTERVALS_MS.find(
      (interval) =>
        (interval / TIME_BUCKET_MS) * columnWidth >=
        LABEL_WIDTHS[clockPrecision(interval)] + LABEL_GAP,
    ) ?? DAY_MS
  );
}

export function timeAxis(columns: TimeBucket[], columnWidth: number, nowMs = Date.now()) {
  const interval = tickInterval(columnWidth);
  const precision = clockPrecision(interval);
  const axisWidth = columns.length * columnWidth;
  let axis = "";
  let labeledDayMs = nowMs;

  for (const [position, { from }] of columns.entries()) {
    const localFrom = from - new Date(from).getTimezoneOffset() * MINUTE_MS;
    const untilTick = (interval - (localFrom % interval)) % interval;
    if (untilTick >= TIME_BUCKET_MS) {
      continue;
    }
    const tickMs = from + untilTick;
    const time = formatTime(tickMs, precision);
    const label = isSameDay(tickMs, labeledDayMs) ? time : `${dayFormatter.format(tickMs)} ${time}`;
    const labelStart = position * columnWidth;
    const overlaps = axis !== "" && labelStart < axis.length + LABEL_GAP;
    if (!overlaps && labelStart + label.length <= axisWidth) {
      axis = axis.padEnd(labelStart) + label;
      labeledDayMs = tickMs;
    }
  }

  return axis;
}
