import { DeltaBar, DeltaScale } from "#ui/DeltaBar.tsx";
import { createServiceColumn } from "#ui/ServiceName.tsx";
import { Cell, type Column, Table } from "#ui/table/Table.tsx";
import type { TableState } from "#ui/table/useTable.ts";
import { formatDuration, formatSignedDuration } from "#utils/format.ts";

import { type OperationDiff, getSelfDelta } from "./spanDiff.ts";

interface OperationDiffTableProps {
  table: TableState<OperationDiff>;
  maxDeltaMs: number;
}

export function OperationDiffTable({ table, maxDeltaMs }: OperationDiffTableProps) {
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
      width: { grow: 3, min: 12 },
      cell(operation) {
        return <Cell>{operation.name}</Cell>;
      },
    },
    {
      id: "spans",
      header: "Spans",
      width: 11,
      align: "right",
      hideOrder: 3,
      cell(operation) {
        return (
          <Cell muted>
            {operation.beforeCount} → {operation.afterCount}
          </Cell>
        );
      },
    },
    {
      id: "beforeSelfMs",
      header: "Self before",
      width: 11,
      align: "right",
      hideOrder: 2,
      cell(operation) {
        return <Cell>{formatDuration(operation.beforeSelfMs)}</Cell>;
      },
    },
    {
      id: "afterSelfMs",
      header: "Self after",
      width: 11,
      align: "right",
      hideOrder: 2,
      cell(operation) {
        return <Cell>{formatDuration(operation.afterSelfMs)}</Cell>;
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
      width: { grow: 2, min: 8 },
      hideOrder: 1,
      cell(operation) {
        return <DeltaBar deltaMs={getSelfDelta(operation)} maxDeltaMs={maxDeltaMs} />;
      },
    },
  ];

  return <Table table={table} columns={columns} />;
}
