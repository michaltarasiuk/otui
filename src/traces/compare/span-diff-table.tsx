import { selfDelta, type SpanDiff } from "#traces/span-diff.ts";
import type { Span } from "#traces/span.ts";
import { COLUMN_SERVICE_WIDTH } from "#ui/columns.ts";
import { DeltaBar, DeltaScale } from "#ui/delta-bar.tsx";
import { ServiceName } from "#ui/service-name.tsx";
import { Rows } from "#ui/table/rows.tsx";
import { Cell, Column, Row, TableHeader } from "#ui/table/table.tsx";
import type { Selection } from "#ui/table/use-selection.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/is-defined.ts";
import { indent } from "#utils/text.ts";
import { formatDuration, formatOffset } from "#utils/time.ts";

const COLUMN_NAME_GROW = 3;
const COLUMN_DURATION_WIDTH = 11;
const COLUMN_CHANGE_WIDTH = 9;
const COLUMN_BAR_GROW = 2;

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
    <Cell width={COLUMN_DURATION_WIDTH} align="right" muted={!isDefined(span)}>
      {isDefined(span) ? formatDuration(selfMs) : "-"}
    </Cell>
  );
}

interface SpanDiffTableProps {
  selection: Selection<SpanDiff>;
  maxDeltaMs: number;
}

export function SpanDiffTable({ selection, maxDeltaMs }: SpanDiffTableProps) {
  return (
    <>
      <TableHeader>
        <Column width={COLUMN_SERVICE_WIDTH}>Service</Column>
        <Column grow={COLUMN_NAME_GROW}>Name</Column>
        <Column width={COLUMN_DURATION_WIDTH} align="right">
          Self before
        </Column>
        <Column width={COLUMN_DURATION_WIDTH} align="right">
          Self after
        </Column>
        <Column width={COLUMN_CHANGE_WIDTH} align="right">
          Change
        </Column>
        <DeltaScale grow={COLUMN_BAR_GROW} maxDeltaMs={maxDeltaMs} />
      </TableHeader>
      <Rows selection={selection}>
        {(row) => (
          <Row>
            <Cell width={COLUMN_SERVICE_WIDTH} muted>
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
            <DeltaBar grow={COLUMN_BAR_GROW} deltaMs={selfDelta(row)} maxDeltaMs={maxDeltaMs} />
          </Row>
        )}
      </Rows>
    </>
  );
}
