import { Cell, type Column, Table } from "#ui/table/Table.tsx";
import type { Selection } from "#ui/table/useSelection.ts";

import type { Metric } from "./metric.ts";
import type { Series } from "./series.ts";
import { type AttributeColumn, cellValue } from "./seriesColumns.ts";
import { hasStopped, seriesStats, statLabels } from "./seriesStats.ts";

const COLUMN_STAT_WIDTH = 10;

function columnId({ source, key }: AttributeColumn) {
  return `${source}.${key}`;
}

interface SeriesTableProps {
  selection: Selection<Series>;
  metric: Metric;
  columns: AttributeColumn[];
  now: number;
}

export function SeriesTable({ selection, metric, columns, now }: SeriesTableProps) {
  const labels = statLabels(metric.type);
  const tableColumns: Record<string, Column> = {
    ...(columns.length === 0 && { none: { title: "Attributes", grow: 1 } }),
    ...Object.fromEntries(
      columns.map((column) => [columnId(column), { title: column.key, grow: column.weight }]),
    ),
    ...Object.fromEntries(
      labels.map((label) => [label, { title: label, width: COLUMN_STAT_WIDTH, align: "right" }]),
    ),
  };

  return (
    <Table selection={selection} columns={tableColumns}>
      {(row) => {
        const stats = seriesStats(metric, row);
        const stopped = hasStopped(row, now);
        const cells: Record<string, React.ReactNode> = { none: <Cell muted>none</Cell> };
        for (const column of columns) {
          cells[columnId(column)] = <Cell muted={stopped}>{cellValue(row, column)}</Cell>;
        }
        for (const [index, label] of labels.entries()) {
          cells[label] = <Cell muted={stopped}>{stats[index]}</Cell>;
        }
        return cells;
      }}
    </Table>
  );
}
