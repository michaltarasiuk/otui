import type { ColorInput } from "@opentui/core";

import { useAvailableSize } from "#ui/AvailableSizeContext.tsx";
import { THEME } from "#ui/theme.ts";
import { formatInteger } from "#utils/format.ts";

import { type Bucket, toBuckets, limitBuckets, type Distribution } from "./distribution.ts";
import { formatMetricValue } from "./metricValue.ts";

const LABEL_COLUMN_WIDTH = 11;
const COUNT_COLUMN_WIDTH = 9;

function trimEmptyBuckets(buckets: Bucket[]) {
  const first = buckets.findIndex((bucket) => bucket.count > 0);
  const last = buckets.findLastIndex((bucket) => bucket.count > 0);
  return first === -1 ? [] : buckets.slice(first, last + 1);
}

function getBucketLabel({ lower, upper }: Bucket, unit: string) {
  return upper === Infinity
    ? `> ${formatMetricValue(lower, unit)}`
    : `≤ ${formatMetricValue(upper, unit)}`;
}

function getBarLength(count: number, maxCount: number, maxBarLength: number) {
  return count > 0 ? Math.max(1, Math.round((count / maxCount) * maxBarLength)) : 0;
}

interface BucketChartProps {
  distribution: Distribution;
  unit: string;
  color: ColorInput;
}

export function BucketChart({ distribution, unit, color }: BucketChartProps) {
  const { width } = useAvailableSize();

  const buckets = trimEmptyBuckets(toBuckets(limitBuckets(distribution, 16)));
  const maxCount = Math.max(...buckets.map((bucket) => bucket.count));
  const maxBarLength = Math.max(0, width - LABEL_COLUMN_WIDTH - COUNT_COLUMN_WIDTH - 4);

  return (
    <box>
      {buckets.map((bucket) => (
        <box key={bucket.lower} flexDirection="row" gap={2}>
          <text
            width={LABEL_COLUMN_WIDTH}
            flexShrink={0}
            fg={THEME.textMuted}
            wrapMode="none"
            truncate
          >
            {getBucketLabel(bucket, unit)}
          </text>
          <text flexGrow={1} fg={color} wrapMode="none">
            {"■".repeat(getBarLength(bucket.count, maxCount, maxBarLength))}
          </text>
          <text width={COUNT_COLUMN_WIDTH} flexShrink={0} textAlign="right" fg={THEME.text}>
            {formatInteger(bucket.count)}
          </text>
        </box>
      ))}
    </box>
  );
}
