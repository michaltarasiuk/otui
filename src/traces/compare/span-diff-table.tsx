import { selfDelta, type SpanDiff } from "#traces/span-diff.ts";
import type { Span } from "#traces/span.ts";
import { COLUMN_SERVICE_WIDTH } from "#ui/columns.ts";
import { DeltaBar, DeltaScale } from "#ui/delta-bar.tsx";
import { ServiceName } from "#ui/service-name.tsx";
import { Rows } from "#ui/table/rows.tsx";
import { Cell, Column, Row, rowWidth, TableHeader, useShown } from "#ui/table/table.tsx";
import type { Selection } from "#ui/table/use-selection.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/is-defined.ts";
import { indent } from "#utils/text.ts";
import { formatDuration, formatOffset } from "#utils/time.ts";

const COLUMN_NAME_GROW = 3;
const COLUMN_DURATION_WIDTH = 11;
const COLUMN_CHANGE_WIDTH = 9;
const COLUMN_BAR_GROW = 2;
const COLUMN_NAME_MIN_WIDTH = 12;
const COLUMN_BAR_MIN_WIDTH = 8;

const SERVICE_HIDDEN_BELOW = rowWidth([
  COLUMN_SERVICE_WIDTH,
  COLUMN_NAME_MIN_WIDTH,
  COLUMN_CHANGE_WIDTH,
]);
const SELF_TIME_HIDDEN_BELOW = rowWidth([
  COLUMN_SERVICE_WIDTH,
  COLUMN_NAME_MIN_WIDTH,
  COLUMN_DURATION_WIDTH,
  COLUMN_DURATION_WIDTH,
  COLUMN_CHANGE_WIDTH,
]);
const BAR_HIDDEN_BELOW = rowWidth([
  COLUMN_SERVICE_WIDTH,
  COLUMN_NAME_MIN_WIDTH,
  COLUMN_DURATION_WIDTH,
  COLUMN_DURATION_WIDTH,
  COLUMN_CHANGE_WIDTH,
  COLUMN_BAR_MIN_WIDTH,
]);

function change(row: SpanDiff) {
  if (!isDefined(row.before)) {
    return "added";
  }
  if (!isDefined(row.after)) {
    return "removed";
  }
  return formatOffset(selfDelta(row));
}

function isError({ before, after }: SpanDiff) {
  return (before?.is_error ?? false) || (after?.is_error ?? false);
}

interface SelfTimeCellProps {
  span?: Span;
  selfMs: number;
}

function SelfTimeCell({ span, selfMs }: SelfTimeCellProps) {
  return (
    <Cell
      width={COLUMN_DURATION_WIDTH}
      align="right"
      hideBelow={SELF_TIME_HIDDEN_BELOW}
      muted={!isDefined(span)}
    >
      {isDefined(span) ? formatDuration(selfMs) : "-"}
    </Cell>
  );
}

interface SpanDiffTableProps {
  selection: Selection<SpanDiff>;
  maxDeltaMs: number;
}

export function SpanDiffTable({ selection, maxDeltaMs }: SpanDiffTableProps) {
  const barShown = useShown(BAR_HIDDEN_BELOW);

  return (
    <>
      <TableHeader>
        <Column width={COLUMN_SERVICE_WIDTH} hideBelow={SERVICE_HIDDEN_BELOW}>
          Service
        </Column>
        <Column grow={COLUMN_NAME_GROW}>Name</Column>
        <Column width={COLUMN_DURATION_WIDTH} align="right" hideBelow={SELF_TIME_HIDDEN_BELOW}>
          Self before
        </Column>
        <Column width={COLUMN_DURATION_WIDTH} align="right" hideBelow={SELF_TIME_HIDDEN_BELOW}>
          Self after
        </Column>
        <Column width={COLUMN_CHANGE_WIDTH} align="right">
          Change
        </Column>
        {barShown && <DeltaScale grow={COLUMN_BAR_GROW} maxDeltaMs={maxDeltaMs} />}
      </TableHeader>
      <Rows selection={selection}>
        {(row) => (
          <Row>
            <Cell width={COLUMN_SERVICE_WIDTH} hideBelow={SERVICE_HIDDEN_BELOW} muted>
              {isDefined(row.serviceName) && <ServiceName name={row.serviceName} />}
            </Cell>
            <Cell grow={COLUMN_NAME_GROW} color={isError(row) ? THEME.textError : THEME.text}>
              {indent(row.depth)}
              {row.name}
            </Cell>
            <SelfTimeCell span={row.before} selfMs={row.beforeSelfMs} />
            <SelfTimeCell span={row.after} selfMs={row.afterSelfMs} />
            <Cell width={COLUMN_CHANGE_WIDTH} align="right">
              {change(row)}
            </Cell>
            {barShown && (
              <DeltaBar grow={COLUMN_BAR_GROW} deltaMs={selfDelta(row)} maxDeltaMs={maxDeltaMs} />
            )}
          </Row>
        )}
      </Rows>
    </>
  );
}
