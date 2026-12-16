import { DeltaBar, DeltaScale } from "#ui/DeltaBar.tsx";
import { ServiceName } from "#ui/ServiceName.tsx";
import { Cell, createColumnHelper, Table } from "#ui/table/Table.tsx";
import type { Table as TableInstance } from "#ui/table/useTable.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { indent } from "#utils/text.ts";
import { formatDuration, formatOffset } from "#utils/time.ts";

import type { Span } from "./span.ts";
import { selfDelta, spanChange, type SpanDiff } from "./spanDiff.ts";

const columnHelper = createColumnHelper<SpanDiff>();

function changeText(row: SpanDiff) {
  const change = spanChange(row);
  return change === "changed" ? formatOffset(selfDelta(row)) : change;
}

function isError({ before, after }: SpanDiff) {
  return (before?.is_error ?? false) || (after?.is_error ?? false);
}

interface SelfTimeCellProps {
  span?: Span;
  selfMs: number;
}

function SelfTimeCell({ span, selfMs }: SelfTimeCellProps) {
  return <Cell muted={!isDefined(span)}>{isDefined(span) ? formatDuration(selfMs) : "-"}</Cell>;
}

interface SpanDiffTableProps {
  table: TableInstance<SpanDiff>;
  maxDeltaMs: number;
}

export function SpanDiffTable({ table, maxDeltaMs }: SpanDiffTableProps) {
  const columns = [
    columnHelper.accessor("serviceName", {
      header: "Service",
      size: 18,
      hideOrder: 3,
      cell: (info) => {
        const serviceName = info.getValue();
        return <Cell muted>{isDefined(serviceName) && <ServiceName name={serviceName} />}</Cell>;
      },
    }),
    columnHelper.accessor("name", {
      header: "Name",
      minSize: 12,
      grow: 3,
      cell: ({ getValue, row }) => (
        <Cell color={isError(row.item) ? THEME.textError : undefined}>
          {indent(row.item.depth)}
          {getValue()}
        </Cell>
      ),
    }),
    columnHelper.accessor("beforeSelfMs", {
      header: "Self before",
      size: 11,
      align: "right",
      hideOrder: 2,
      cell: ({ getValue, row }) => <SelfTimeCell span={row.item.before} selfMs={getValue()} />,
    }),
    columnHelper.accessor("afterSelfMs", {
      header: "Self after",
      size: 11,
      align: "right",
      hideOrder: 2,
      cell: ({ getValue, row }) => <SelfTimeCell span={row.item.after} selfMs={getValue()} />,
    }),
    columnHelper.display({
      id: "change",
      header: "Change",
      size: 9,
      align: "right",
      cell: ({ row }) => <Cell>{changeText(row.item)}</Cell>,
    }),
    columnHelper.display({
      id: "bar",
      header: () => <DeltaScale maxDeltaMs={maxDeltaMs} />,
      minSize: 8,
      grow: 2,
      hideOrder: 1,
      cell: ({ row }) => <DeltaBar deltaMs={selfDelta(row.item)} maxDeltaMs={maxDeltaMs} />,
    }),
  ];

  return <Table table={table} columns={columns} />;
}
