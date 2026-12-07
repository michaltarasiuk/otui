import { operationDelta, type OperationDiff } from "#traces/span-diff.ts";
import { COLUMN_SERVICE_WIDTH } from "#ui/columns.ts";
import { DeltaBar, DeltaScale } from "#ui/delta-bar.tsx";
import { ServiceName } from "#ui/service-name.tsx";
import { Rows } from "#ui/table/rows.tsx";
import { Cell, Column, Row, rowWidth, TableHeader, useShown } from "#ui/table/table.tsx";
import type { Selection } from "#ui/table/use-selection.ts";
import { isDefined } from "#utils/is-defined.ts";
import { formatDuration, formatOffset } from "#utils/time.ts";

const COLUMN_NAME_GROW = 3;
const COLUMN_COUNT_WIDTH = 11;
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
const SPANS_HIDDEN_BELOW = rowWidth([
  COLUMN_SERVICE_WIDTH,
  COLUMN_NAME_MIN_WIDTH,
  COLUMN_COUNT_WIDTH,
  COLUMN_CHANGE_WIDTH,
]);
const SELF_TIME_HIDDEN_BELOW = rowWidth([
  COLUMN_SERVICE_WIDTH,
  COLUMN_NAME_MIN_WIDTH,
  COLUMN_COUNT_WIDTH,
  COLUMN_DURATION_WIDTH,
  COLUMN_DURATION_WIDTH,
  COLUMN_CHANGE_WIDTH,
]);
const BAR_HIDDEN_BELOW = rowWidth([
  COLUMN_SERVICE_WIDTH,
  COLUMN_NAME_MIN_WIDTH,
  COLUMN_COUNT_WIDTH,
  COLUMN_DURATION_WIDTH,
  COLUMN_DURATION_WIDTH,
  COLUMN_CHANGE_WIDTH,
  COLUMN_BAR_MIN_WIDTH,
]);

interface OperationDiffTableProps {
  selection: Selection<OperationDiff>;
  maxDeltaMs: number;
}

export function OperationDiffTable({ selection, maxDeltaMs }: OperationDiffTableProps) {
  const barShown = useShown(BAR_HIDDEN_BELOW);

  return (
    <>
      <TableHeader>
        <Column width={COLUMN_SERVICE_WIDTH} hideBelow={SERVICE_HIDDEN_BELOW}>
          Service
        </Column>
        <Column grow={COLUMN_NAME_GROW}>Operation</Column>
        <Column width={COLUMN_COUNT_WIDTH} align="right" hideBelow={SPANS_HIDDEN_BELOW}>
          Spans
        </Column>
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
        {(operation) => (
          <Row>
            <Cell width={COLUMN_SERVICE_WIDTH} hideBelow={SERVICE_HIDDEN_BELOW} muted>
              {isDefined(operation.serviceName) && <ServiceName name={operation.serviceName} />}
            </Cell>
            <Cell grow={COLUMN_NAME_GROW}>{operation.name}</Cell>
            <Cell width={COLUMN_COUNT_WIDTH} align="right" hideBelow={SPANS_HIDDEN_BELOW} muted>
              {operation.beforeCount} → {operation.afterCount}
            </Cell>
            <Cell width={COLUMN_DURATION_WIDTH} align="right" hideBelow={SELF_TIME_HIDDEN_BELOW}>
              {formatDuration(operation.beforeMs)}
            </Cell>
            <Cell width={COLUMN_DURATION_WIDTH} align="right" hideBelow={SELF_TIME_HIDDEN_BELOW}>
              {formatDuration(operation.afterMs)}
            </Cell>
            <Cell width={COLUMN_CHANGE_WIDTH} align="right">
              {formatOffset(operationDelta(operation))}
            </Cell>
            {barShown && (
              <DeltaBar
                grow={COLUMN_BAR_GROW}
                deltaMs={operationDelta(operation)}
                maxDeltaMs={maxDeltaMs}
              />
            )}
          </Row>
        )}
      </Rows>
    </>
  );
}
