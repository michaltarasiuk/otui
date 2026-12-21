import { serviceColumn } from "#ui/ServiceName.tsx";
import { Cell, type Column, Table } from "#ui/table/Table.tsx";
import type { TableState } from "#ui/table/useTable.ts";
import { formatInteger } from "#utils/number.ts";
import { formatTime } from "#utils/time.ts";

import { type Metric, type MetricSort, typeLabel } from "./metric.ts";

const columns: Column<Metric>[] = [
  {
    id: "last_time",
    header: "Time",
    width: 12,
    cell: (metric) => <Cell muted>{formatTime(metric.last_time)}</Cell>,
  },
  serviceColumn({ hideOrder: 3, getName: (metric) => metric.service_name }),
  {
    id: "name",
    header: "Name",
    width: { grow: 1, min: 12 },
    cell: (metric) => <Cell>{metric.name}</Cell>,
  },
  {
    id: "type",
    header: "Type",
    width: 13,
    hideOrder: 2,
    cell: (metric) => <Cell muted>{typeLabel(metric.type)}</Cell>,
  },
  {
    id: "unit",
    header: "Unit",
    width: 10,
    hideOrder: 1,
    cell: (metric) => <Cell muted>{metric.unit}</Cell>,
  },
  {
    id: "series_count",
    header: "Series",
    width: 8,
    align: "right",
    cell: (metric) => <Cell>{formatInteger(metric.series_count)}</Cell>,
  },
];

interface MetricTableProps {
  table: TableState<Metric>;
  sort: MetricSort;
}

export function MetricTable({ table, sort }: MetricTableProps) {
  return <Table table={table} columns={columns} sort={sort} />;
}
