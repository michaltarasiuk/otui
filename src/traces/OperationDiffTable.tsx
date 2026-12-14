import { COLUMN_SERVICE_WIDTH } from "#ui/columns.ts";
import { DeltaBar, DeltaScale } from "#ui/DeltaBar.tsx";
import { ServiceName } from "#ui/ServiceName.tsx";
import { Cell, type Column, Table } from "#ui/table/Table.tsx";
import type { Selection } from "#ui/table/useSelection.ts";
import { isDefined } from "#utils/isDefined.ts";
import { formatDuration, formatOffset } from "#utils/time.ts";

import { operationDelta, type OperationDiff } from "./spanDiff.ts";

const COLUMN_DURATION_WIDTH = 11;

interface OperationDiffTableProps {
  selection: Selection<OperationDiff>;
  maxDeltaMs: number;
}

export function OperationDiffTable({ selection, maxDeltaMs }: OperationDiffTableProps) {
  const columns = {
    service: { title: "Service", width: COLUMN_SERVICE_WIDTH, hideOrder: 4 },
    name: { title: "Operation", grow: 3, minWidth: 12 },
    spans: { title: "Spans", width: 11, align: "right", hideOrder: 3 },
    selfBefore: {
      title: "Self before",
      width: COLUMN_DURATION_WIDTH,
      align: "right",
      hideOrder: 2,
    },
    selfAfter: { title: "Self after", width: COLUMN_DURATION_WIDTH, align: "right", hideOrder: 2 },
    change: { title: "Change", width: 9, align: "right" },
    bar: { title: <DeltaScale maxDeltaMs={maxDeltaMs} />, grow: 2, minWidth: 8, hideOrder: 1 },
  } satisfies Record<string, Column>;

  return (
    <Table selection={selection} columns={columns}>
      {(operation) => ({
        service: (
          <Cell muted>
            {isDefined(operation.serviceName) && <ServiceName name={operation.serviceName} />}
          </Cell>
        ),
        name: <Cell>{operation.name}</Cell>,
        spans: (
          <Cell muted>
            {operation.beforeCount} → {operation.afterCount}
          </Cell>
        ),
        selfBefore: <Cell>{formatDuration(operation.beforeMs)}</Cell>,
        selfAfter: <Cell>{formatDuration(operation.afterMs)}</Cell>,
        change: <Cell>{formatOffset(operationDelta(operation))}</Cell>,
        bar: <DeltaBar deltaMs={operationDelta(operation)} maxDeltaMs={maxDeltaMs} />,
      })}
    </Table>
  );
}
