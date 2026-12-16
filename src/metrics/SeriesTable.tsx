import { Cell, createColumnHelper, Table } from "#ui/table/Table.tsx";
import type { Table as TableInstance } from "#ui/table/useTable.ts";

import type { Metric } from "./metric.ts";
import type { Series } from "./series.ts";
import { type AttributeColumn, cellValue } from "./seriesColumns.ts";
import { hasStopped, formatSeriesStats, statLabels } from "./seriesStats.ts";

const columnHelper = createColumnHelper<Series>();

interface SeriesTableProps {
  table: TableInstance<Series>;
  metric: Metric;
  columns: AttributeColumn[];
  now: number;
}

export function SeriesTable({ table, metric, columns, now }: SeriesTableProps) {
  const attributeColumns = columns.map((column) =>
    columnHelper.display({
      id: `${column.source}.${column.key}`,
      header: column.key,
      grow: column.weight,
      cell: ({ row }) => (
        <Cell muted={hasStopped(row.item, now)}>{cellValue(row.item, column)}</Cell>
      ),
    }),
  );
  const noAttributesColumn = columnHelper.display({
    id: "none",
    header: "Attributes",
    grow: 1,
    cell: () => <Cell muted>none</Cell>,
  });
  const statColumns = statLabels(metric.type).map((label, index) =>
    columnHelper.display({
      id: label,
      header: label,
      size: 10,
      align: "right",
      cell: ({ row }) => (
        <Cell muted={hasStopped(row.item, now)}>{formatSeriesStats(metric, row.item)[index]}</Cell>
      ),
    }),
  );

  return (
    <Table
      table={table}
      columns={[
        ...(attributeColumns.length === 0 ? [noAttributesColumn] : attributeColumns),
        ...statColumns,
      ]}
    />
  );
}
