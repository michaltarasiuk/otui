import { ServiceName } from "#ui/ServiceName.tsx";
import { Cell, createColumnHelper, Table } from "#ui/table/Table.tsx";
import type { Table as TableInstance } from "#ui/table/useTable.ts";
import { isDefined } from "#utils/isDefined.ts";
import { formatInteger } from "#utils/number.ts";
import { formatTime } from "#utils/time.ts";

import { type Metric, type MetricSort, typeLabel } from "./metric.ts";

const columnHelper = createColumnHelper<Metric>();

const columns = [
  columnHelper.accessor("last_time", {
    header: "Time",
    size: 12,
    cell: (info) => <Cell muted>{formatTime(info.getValue())}</Cell>,
  }),
  columnHelper.accessor("service_name", {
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
    grow: 1,
    cell: (info) => <Cell>{info.getValue()}</Cell>,
  }),
  columnHelper.accessor("type", {
    header: "Type",
    size: 13,
    hideOrder: 2,
    cell: (info) => <Cell muted>{typeLabel(info.getValue())}</Cell>,
  }),
  columnHelper.accessor("unit", {
    header: "Unit",
    size: 10,
    hideOrder: 1,
    cell: (info) => <Cell muted>{info.getValue()}</Cell>,
  }),
  columnHelper.accessor("series_count", {
    header: "Series",
    size: 8,
    align: "right",
    cell: (info) => <Cell>{formatInteger(info.getValue())}</Cell>,
  }),
];

interface MetricTableProps {
  table: TableInstance<Metric>;
  sort: MetricSort;
}

export function MetricTable({ table, sort }: MetricTableProps) {
  return <Table table={table} columns={columns} sort={sort} />;
}
