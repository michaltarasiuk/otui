import { DELTA_BAR_WIDTH, DeltaBar, DeltaScale } from "#ui/DeltaBar.tsx";
import { createServiceColumn } from "#ui/ServiceName.tsx";
import { Cell, type Column, Table, TreeCell } from "#ui/table/Table.tsx";
import type { TableState } from "#ui/table/useTable.ts";
import { THEME } from "#ui/theme.ts";
import { formatDuration, formatSignedDuration } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";
import { toOneLine } from "#utils/text.ts";

import type { Span } from "./span.ts";
import { getSelfDelta, type SpanDiff } from "./spanDiff.ts";

function getChangeText(diff: SpanDiff) {
  return diff.change === "changed" ? formatSignedDuration(getSelfDelta(diff)) : diff.change;
}

function isError({ before, after }: SpanDiff) {
  return (before?.is_error ?? false) || (after?.is_error ?? false);
}

interface SpanDiffTableProps {
  table: TableState<SpanDiff>;
  maxDeltaMs: number;
}

export function SpanDiffTable({ table, maxDeltaMs }: SpanDiffTableProps) {
  const columns: Column<SpanDiff>[] = [
    createServiceColumn({
      hideOrder: 3,
      getName(diff) {
        return diff.serviceName;
      },
    }),
    {
      id: "name",
      header: "Name",
      width: { grow: 1, min: 20 },
      cell(diff) {
        return (
          <TreeCell depth={diff.depth} color={isError(diff) ? THEME.textError : undefined}>
            {toOneLine(diff.name)}
          </TreeCell>
        );
      },
    },
    {
      id: "beforeSelfMs",
      header: "Self before",
      width: 11,
      align: "right",
      hideOrder: 2,
      cell(diff) {
        return <SelfTimeCell span={diff.before} selfMs={diff.beforeSelfMs} />;
      },
    },
    {
      id: "afterSelfMs",
      header: "Self after",
      width: 11,
      align: "right",
      hideOrder: 2,
      cell(diff) {
        return <SelfTimeCell span={diff.after} selfMs={diff.afterSelfMs} />;
      },
    },
    {
      id: "change",
      header: "Change",
      width: 9,
      align: "right",
      cell(diff) {
        return <Cell>{getChangeText(diff)}</Cell>;
      },
    },
    {
      id: "bar",
      header: <DeltaScale maxDeltaMs={maxDeltaMs} />,
      width: DELTA_BAR_WIDTH,
      hideOrder: 1,
      cell(diff) {
        return <DeltaBar deltaMs={getSelfDelta(diff)} maxDeltaMs={maxDeltaMs} />;
      },
    },
  ];

  return <Table table={table} columns={columns} />;
}

interface SelfTimeCellProps {
  span?: Span;
  selfMs: number;
}

function SelfTimeCell({ span, selfMs }: SelfTimeCellProps) {
  return <Cell muted={!isDefined(span)}>{isDefined(span) ? formatDuration(selfMs) : "-"}</Cell>;
}
