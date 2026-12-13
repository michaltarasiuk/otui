import type { ColorInput } from "@opentui/core";

import { useAvailableSize } from "#ui/AvailableSizeContext.tsx";
import { COLUMN_GAP } from "#ui/columns.ts";
import { THEME } from "#ui/theme.ts";
import { formatInteger } from "#utils/number.ts";

import { type Bucket, bucketsOf, limitBuckets, type Distribution } from "./distribution.ts";
import { formatMetricValue } from "./metricValue.ts";

const COLUMN_LABEL_WIDTH = 11;
const COLUMN_COUNT_WIDTH = 9;

function nonEmptyRange(buckets: Bucket[]) {
  const first = buckets.findIndex((bucket) => bucket.count > 0);
  const last = buckets.findLastIndex((bucket) => bucket.count > 0);
  return first === -1 ? [] : buckets.slice(first, last + 1);
}

function bucketLabel({ lower, upper }: Bucket, unit: string) {
  return upper === Infinity
    ? `> ${formatMetricValue(lower, unit)}`
    : `≤ ${formatMetricValue(upper, unit)}`;
}

function barLength(count: number, maxCount: number, barColumns: number) {
  return count > 0 ? Math.max(1, Math.round((count / maxCount) * barColumns)) : 0;
}

interface BucketBarsProps {
  distribution: Distribution;
  unit: string;
  color: ColorInput;
}

export function BucketBars({ distribution, unit, color }: BucketBarsProps) {
  const { width } = useAvailableSize();

  const buckets = nonEmptyRange(bucketsOf(limitBuckets(distribution, 16)));
  const maxCount = Math.max(...buckets.map((bucket) => bucket.count));
  const barColumns = Math.max(0, width - COLUMN_LABEL_WIDTH - COLUMN_COUNT_WIDTH - 2 * COLUMN_GAP);

  return (
    <box>
      {buckets.map((bucket) => (
        <box key={bucket.lower} flexDirection="row" gap={COLUMN_GAP}>
          <text
            width={COLUMN_LABEL_WIDTH}
            flexShrink={0}
            fg={THEME.textMuted}
            wrapMode="none"
            truncate
          >
            {bucketLabel(bucket, unit)}
          </text>
          <text flexGrow={1} fg={color} wrapMode="none">
            {"■".repeat(barLength(bucket.count, maxCount, barColumns))}
          </text>
          <text width={COLUMN_COUNT_WIDTH} flexShrink={0} textAlign="right" fg={THEME.text}>
            {formatInteger(bucket.count)}
          </text>
        </box>
      ))}
    </box>
  );
}
