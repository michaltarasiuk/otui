import { Cell, type Column, Table } from "#ui/table/Table.tsx";
import type { TableState } from "#ui/table/useTable.ts";

import type { Metric } from "./metric.ts";
import type { Series } from "./series.ts";
import { type AttributeColumn, getCellValue } from "./seriesColumns.ts";
import { hasStopped, formatSeriesStats, getStatLabels } from "./seriesStats.ts";

const NO_ATTRIBUTES_COLUMN: Column<Series> = {
  id: "none",
  header: "Attributes",
  width: { grow: 1 },
  cell() {
    return <Cell muted>none</Cell>;
  },
};

interface SeriesTableProps {
  table: TableState<Series>;
  metric: Metric;
  columns: AttributeColumn[];
  nowMs: number;
}

export function SeriesTable({ table, metric, columns, nowMs }: SeriesTableProps) {
  const attributeColumns = columns.map((column): Column<Series> => ({
    id: `${column.source}.${column.key}`,
    header: column.key,
    width: { grow: column.weight },
    cell(series) {
      return <Cell muted={hasStopped(series, nowMs)}>{getCellValue(series, column)}</Cell>;
    },
  }));
  const statColumns = getStatLabels(metric.type).map((label): Column<Series> => ({
    id: label,
    header: label,
    width: 10,
    align: "right",
    cell(series) {
      return (
        <Cell muted={hasStopped(series, nowMs)}>{formatSeriesStats(metric, series)[label]}</Cell>
      );
    },
  }));

  return (
    <Table
      table={table}
      columns={[
        ...(attributeColumns.length === 0 ? [NO_ATTRIBUTES_COLUMN] : attributeColumns),
        ...statColumns,
      ]}
    />
  );
}
