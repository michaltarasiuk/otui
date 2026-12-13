import { COLUMN_SERVICE_WIDTH } from "#ui/columns.ts";
import { DeltaBar, DeltaScale } from "#ui/DeltaBar.tsx";
import { ServiceName } from "#ui/ServiceName.tsx";
import { Rows } from "#ui/table/Rows.tsx";
import { Cell, Column, Row, rowWidth, TableHeader, useIsShown } from "#ui/table/Table.tsx";
import type { Selection } from "#ui/table/useSelection.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { indent } from "#utils/text.ts";
import { formatDuration, formatOffset } from "#utils/time.ts";

import type { Span } from "./span.ts";
import { selfDelta, spanChange, type SpanDiff } from "./spanDiff.ts";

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
  const kind = spanChange(row);
  return kind === "changed" ? formatOffset(selfDelta(row)) : kind;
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
  const isBarShown = useIsShown(BAR_HIDDEN_BELOW);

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
        {isBarShown && <DeltaScale grow={COLUMN_BAR_GROW} maxDeltaMs={maxDeltaMs} />}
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
            {isBarShown && (
              <DeltaBar grow={COLUMN_BAR_GROW} deltaMs={selfDelta(row)} maxDeltaMs={maxDeltaMs} />
            )}
          </Row>
        )}
      </Rows>
    </>
  );
}
