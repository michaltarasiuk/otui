import { ServiceName } from "#ui/ServiceName.tsx";
import { Cell, createColumnHelper, Table } from "#ui/table/Table.tsx";
import type { Table as TableInstance } from "#ui/table/useTable.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { formatDuration, formatTime } from "#utils/time.ts";

import type { Trace, TraceSort } from "./trace.ts";

const columnHelper = createColumnHelper<Trace>();

const columns = [
  columnHelper.accessor("start_time", {
    header: "Time",
    size: 12,
    cell: (info) => <Cell muted>{formatTime(info.getValue())}</Cell>,
  }),
  columnHelper.accessor("service_name", {
    header: "Service",
    size: 18,
    hideOrder: 4,
    cell: (info) => {
      const serviceName = info.getValue();
      return <Cell muted>{isDefined(serviceName) && <ServiceName name={serviceName} />}</Cell>;
    },
  }),
  columnHelper.accessor("name", {
    header: "Name",
    minSize: 12,
    grow: 1,
    hideOrder: 1,
    cell: (info) => <Cell>{info.getValue()}</Cell>,
  }),
  columnHelper.accessor("span_count", {
    header: "Spans",
    size: 7,
    align: "right",
    hideOrder: 2,
    cell: (info) => <Cell muted>{info.getValue()}</Cell>,
  }),
  columnHelper.accessor("error_count", {
    header: "Errors",
    size: 8,
    align: "right",
    hideOrder: 3,
    cell: (info) => {
      const errorCount = info.getValue();
      return <Cell color={THEME.textError}>{errorCount > 0 && errorCount}</Cell>;
    },
  }),
  columnHelper.accessor("duration_ms", {
    header: "Duration",
    size: 10,
    align: "right",
    cell: (info) => <Cell>{formatDuration(info.getValue())}</Cell>,
  }),
];

interface TraceTableProps {
  table: TableInstance<Trace>;
  sort: TraceSort;
}

export function TraceTable({ table, sort }: TraceTableProps) {
  return <Table table={table} columns={columns} sort={sort} halfPageKeys />;
}
