import { DeltaBar, DeltaScale } from "#ui/DeltaBar.tsx";
import { serviceColumn } from "#ui/ServiceName.tsx";
import { Cell, type Column, Table } from "#ui/table/Table.tsx";
import type { TableState } from "#ui/table/useTable.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { indent } from "#utils/text.ts";
import { formatDuration, formatOffset } from "#utils/time.ts";

import type { Span } from "./span.ts";
import { selfDelta, type SpanDiff } from "./spanDiff.ts";

function changeText(row: SpanDiff) {
  return row.change === "changed" ? formatOffset(selfDelta(row)) : row.change;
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
  table: TableState<SpanDiff>;
  maxDeltaMs: number;
}

export function SpanDiffTable({ table, maxDeltaMs }: SpanDiffTableProps) {
  const columns: Column<SpanDiff>[] = [
    serviceColumn({ hideOrder: 3, getName: (diff) => diff.serviceName }),
    {
      id: "name",
      header: "Name",
      width: { grow: 3, min: 12 },
      cell: (diff) => (
        <Cell color={isError(diff) ? THEME.textError : undefined}>
          {indent(diff.depth)}
          {diff.name}
        </Cell>
      ),
    },
    {
      id: "beforeSelfMs",
      header: "Self before",
      width: 11,
      align: "right",
      hideOrder: 2,
      cell: (diff) => <SelfTimeCell span={diff.before} selfMs={diff.beforeSelfMs} />,
    },
    {
      id: "afterSelfMs",
      header: "Self after",
      width: 11,
      align: "right",
      hideOrder: 2,
      cell: (diff) => <SelfTimeCell span={diff.after} selfMs={diff.afterSelfMs} />,
    },
    {
      id: "change",
      header: "Change",
      width: 9,
      align: "right",
      cell: (diff) => <Cell>{changeText(diff)}</Cell>,
    },
    {
      id: "bar",
      header: <DeltaScale maxDeltaMs={maxDeltaMs} />,
      width: { grow: 2, min: 8 },
      hideOrder: 1,
      cell: (diff) => <DeltaBar deltaMs={selfDelta(diff)} maxDeltaMs={maxDeltaMs} />,
    },
  ];

  return <Table table={table} columns={columns} />;
}
