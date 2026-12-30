import type { ColorInput } from "@opentui/core";

import { LabeledRow, useRowWidths } from "#ui/LabeledRow.tsx";
import { THEME } from "#ui/theme.ts";
import { formatInteger } from "#utils/format.ts";

import { type Bucket, toBuckets, limitBuckets, type Distribution } from "./distribution.ts";
import { formatMetricValue } from "./metricValue.ts";

const MIN_COUNT_WIDTH = 9;
const COUNT_GAP = 2;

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
  const { content: width } = useRowWidths();

  const buckets = trimEmptyBuckets(toBuckets(limitBuckets(distribution, 16)));
  const maxCount = Math.max(...buckets.map((bucket) => bucket.count));
  const countWidth = Math.max(MIN_COUNT_WIDTH, formatInteger(maxCount).length);
  const maxBarLength = Math.max(0, width - countWidth - COUNT_GAP);

  return (
    <box>
      {buckets.map((bucket) => (
        <LabeledRow key={bucket.lower} label={getBucketLabel(bucket, unit)}>
          <box flexDirection="row" gap={COUNT_GAP}>
            <text flexGrow={1} fg={color} wrapMode="none">
              {"■".repeat(getBarLength(bucket.count, maxCount, maxBarLength))}
            </text>
            <text width={countWidth} flexShrink={0} textAlign="right" fg={THEME.text}>
              {formatInteger(bucket.count)}
            </text>
          </box>
        </LabeledRow>
      ))}
    </box>
  );
}
