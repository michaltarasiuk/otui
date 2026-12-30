import { createServiceColumn } from "#ui/ServiceName.tsx";
import { Cell, type Column, Table } from "#ui/table/Table.tsx";
import type { TableState } from "#ui/table/useTable.ts";
import { formatInteger, formatTime } from "#utils/format.ts";
import { toOneLine } from "#utils/text.ts";

import { type Metric, type MetricSort, getTypeLabel } from "./metric.ts";

const COLUMNS: Column<Metric>[] = [
  {
    id: "last_time",
    header: "Time",
    width: 12,
    cell(metric) {
      return <Cell muted>{formatTime(metric.last_time)}</Cell>;
    },
  },
  createServiceColumn({
    hideOrder: 3,
    getName(metric) {
      return metric.service_name;
    },
  }),
  {
    id: "name",
    header: "Name",
    width: { grow: 1, min: 12 },
    cell(metric) {
      return <Cell>{toOneLine(metric.name)}</Cell>;
    },
  },
  {
    id: "type",
    header: "Type",
    width: 13,
    hideOrder: 2,
    cell(metric) {
      return <Cell muted>{getTypeLabel(metric.type)}</Cell>;
    },
  },
  {
    id: "unit",
    header: "Unit",
    width: 10,
    hideOrder: 1,
    cell(metric) {
      return <Cell muted>{metric.unit}</Cell>;
    },
  },
  {
    id: "series_count",
    header: "Series",
    width: 8,
    align: "right",
    cell(metric) {
      return <Cell>{formatInteger(metric.series_count)}</Cell>;
    },
  },
];

interface MetricTableProps {
  table: TableState<Metric>;
  sort: MetricSort;
}

export function MetricTable({ table, sort }: MetricTableProps) {
  return <Table table={table} columns={COLUMNS} sort={sort} />;
}
