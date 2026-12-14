import { DeltaBar, DeltaScale } from "#ui/DeltaBar.tsx";
import { ServiceName } from "#ui/ServiceName.tsx";
import { Cell, createColumnHelper, Table } from "#ui/table/Table.tsx";
import type { Table as TableInstance } from "#ui/table/useTable.ts";
import { isDefined } from "#utils/isDefined.ts";
import { formatDuration, formatOffset } from "#utils/time.ts";

import { operationDelta, type OperationDiff } from "./spanDiff.ts";

const columnHelper = createColumnHelper<OperationDiff>();

interface OperationDiffTableProps {
  table: TableInstance<OperationDiff>;
  maxDeltaMs: number;
}

export function OperationDiffTable({ table, maxDeltaMs }: OperationDiffTableProps) {
  const columns = [
    columnHelper.accessor("serviceName", {
      header: "Service",
      size: 18,
      hideOrder: 4,
      cell: (info) => {
        const serviceName = info.getValue();
        return <Cell muted>{isDefined(serviceName) && <ServiceName name={serviceName} />}</Cell>;
      },
    }),
    columnHelper.accessor("name", {
      header: "Operation",
      minSize: 12,
      grow: 3,
      cell: (info) => <Cell>{info.getValue()}</Cell>,
    }),
    columnHelper.display({
      id: "spans",
      header: "Spans",
      size: 11,
      align: "right",
      hideOrder: 3,
      cell: ({ row }) => (
        <Cell muted>
          {row.item.beforeCount} → {row.item.afterCount}
        </Cell>
      ),
    }),
    columnHelper.accessor("beforeMs", {
      header: "Self before",
      size: 11,
      align: "right",
      hideOrder: 2,
      cell: (info) => <Cell>{formatDuration(info.getValue())}</Cell>,
    }),
    columnHelper.accessor("afterMs", {
      header: "Self after",
      size: 11,
      align: "right",
      hideOrder: 2,
      cell: (info) => <Cell>{formatDuration(info.getValue())}</Cell>,
    }),
    columnHelper.display({
      id: "change",
      header: "Change",
      size: 9,
      align: "right",
      cell: ({ row }) => <Cell>{formatOffset(operationDelta(row.item))}</Cell>,
    }),
    columnHelper.display({
      id: "bar",
      header: () => <DeltaScale maxDeltaMs={maxDeltaMs} />,
      minSize: 8,
      grow: 2,
      hideOrder: 1,
      cell: ({ row }) => <DeltaBar deltaMs={operationDelta(row.item)} maxDeltaMs={maxDeltaMs} />,
    }),
  ];

  return <Table table={table} columns={columns} />;
}
