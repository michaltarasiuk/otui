import { DELTA_BAR_WIDTH, DeltaBar, DeltaScale } from "#ui/DeltaBar.tsx";
import { createServiceColumn } from "#ui/ServiceName.tsx";
import { Cell, type Column, Table } from "#ui/table/Table.tsx";
import type { TableState } from "#ui/table/useTable.ts";
import { formatDuration, formatInteger, formatSignedDuration } from "#utils/format.ts";
import { toOneLine } from "#utils/text.ts";

import { type OperationDiff, getSelfDelta } from "./spanDiff.ts";

const MIN_SPANS_WIDTH = 11;

function formatSpanCounts({ beforeCount, afterCount }: OperationDiff) {
  return `${formatInteger(beforeCount)} → ${formatInteger(afterCount)}`;
}

interface OperationDiffTableProps {
  table: TableState<OperationDiff>;
  maxDeltaMs: number;
}

export function OperationDiffTable({ table, maxDeltaMs }: OperationDiffTableProps) {
  const spansWidth = Math.max(
    MIN_SPANS_WIDTH,
    ...table.rows.map((operation) => formatSpanCounts(operation).length),
  );
  const columns: Column<OperationDiff>[] = [
    createServiceColumn({
      hideOrder: 4,
      getName(operation) {
        return operation.serviceName;
      },
    }),
    {
      id: "name",
      header: "Operation",
      width: { grow: 1, min: 20 },
      cell(operation) {
        return <Cell>{toOneLine(operation.name)}</Cell>;
      },
    },
    {
      id: "spans",
      header: "Spans",
      width: spansWidth,
      align: "right",
      hideOrder: 1,
      cell(operation) {
        return <Cell muted>{formatSpanCounts(operation)}</Cell>;
      },
    },
    {
      id: "beforeSelfMs",
      header: "Self before",
      width: 11,
      align: "right",
      hideOrder: 3,
      cell(operation) {
        return <SelfTimeCell count={operation.beforeCount} selfMs={operation.beforeSelfMs} />;
      },
    },
    {
      id: "afterSelfMs",
      header: "Self after",
      width: 11,
      align: "right",
      hideOrder: 3,
      cell(operation) {
        return <SelfTimeCell count={operation.afterCount} selfMs={operation.afterSelfMs} />;
      },
    },
    {
      id: "change",
      header: "Change",
      width: 9,
      align: "right",
      cell(operation) {
        return <Cell>{formatSignedDuration(getSelfDelta(operation))}</Cell>;
      },
    },
    {
      id: "bar",
      header: <DeltaScale maxDeltaMs={maxDeltaMs} />,
      width: DELTA_BAR_WIDTH,
      hideOrder: 2,
      cell(operation) {
        return <DeltaBar deltaMs={getSelfDelta(operation)} maxDeltaMs={maxDeltaMs} />;
      },
    },
  ];

  return <Table table={table} columns={columns} />;
}

interface SelfTimeCellProps {
  count: number;
  selfMs: number;
}

function SelfTimeCell({ count, selfMs }: SelfTimeCellProps) {
  return count > 0 ? <Cell>{formatDuration(selfMs)}</Cell> : <Cell muted>-</Cell>;
}
