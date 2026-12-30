import { createServiceColumn } from "#ui/ServiceName.tsx";
import { Cell, type Column, Table } from "#ui/table/Table.tsx";
import type { TableState } from "#ui/table/useTable.ts";
import { THEME } from "#ui/theme.ts";
import { formatDuration, formatInteger, formatTime } from "#utils/format.ts";
import { toOneLine } from "#utils/text.ts";

import type { Trace, TraceSort } from "./trace.ts";

const COLUMNS: Column<Trace>[] = [
  {
    id: "start_time",
    header: "Time",
    width: 12,
    cell(trace) {
      return <Cell muted>{formatTime(trace.start_time)}</Cell>;
    },
  },
  createServiceColumn({
    hideOrder: 4,
    getName(trace) {
      return trace.service_name;
    },
  }),
  {
    id: "name",
    header: "Name",
    width: { grow: 1, min: 12 },
    hideOrder: 1,
    cell(trace) {
      return <Cell>{toOneLine(trace.name)}</Cell>;
    },
  },
  {
    id: "span_count",
    header: "Spans",
    width: 7,
    align: "right",
    hideOrder: 2,
    cell(trace) {
      return <Cell muted>{formatInteger(trace.span_count)}</Cell>;
    },
  },
  {
    id: "error_count",
    header: "Errors",
    width: 8,
    align: "right",
    hideOrder: 3,
    cell(trace) {
      return (
        <Cell color={THEME.textError}>
          {trace.error_count > 0 && formatInteger(trace.error_count)}
        </Cell>
      );
    },
  },
  {
    id: "duration_ms",
    header: "Duration",
    width: 10,
    align: "right",
    cell(trace) {
      return <Cell>{formatDuration(trace.duration_ms)}</Cell>;
    },
  },
];

interface TraceTableProps {
  table: TableState<Trace>;
  sort: TraceSort;
}

export function TraceTable({ table, sort }: TraceTableProps) {
  return <Table table={table} columns={COLUMNS} sort={sort} halfPageKeys />;
}
