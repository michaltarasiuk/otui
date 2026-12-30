import { Cell, type Column, Table } from "#ui/table/Table.tsx";
import type { TableState } from "#ui/table/useTable.ts";
import { toOneLine } from "#utils/text.ts";

import type { Metric } from "./metric.ts";
import { removeCustomUnit } from "./metricValue.ts";
import type { Series } from "./series.ts";
import { type AttributeColumn, getCellValue } from "./seriesColumns.ts";
import { hasStopped, formatSeriesStats, getStatLabels } from "./seriesStats.ts";

const MIN_ATTRIBUTE_WIDTH = 12;
const MIN_STAT_WIDTH = 10;
const MAIN_STAT_COUNT = 3;

const NO_ATTRIBUTES_COLUMN: Column<Series> = {
  id: "none",
  header: "Attributes",
  width: { grow: 1, min: MIN_ATTRIBUTE_WIDTH },
  cell() {
    return <Cell muted>none</Cell>;
  },
};

function getColumnId({ source, key }: AttributeColumn) {
  return `${source}.${key}`;
}

function getHideOrder([, ...columns]: AttributeColumn[], statLabels: string[]) {
  const attributes = columns.filter(({ source }) => source === "attributes");
  const resourceAttributes = columns.filter(({ source }) => source === "resource_attributes");

  return [
    ...resourceAttributes.map((column) => getColumnId(column)).toReversed(),
    ...statLabels.slice(MAIN_STAT_COUNT).toReversed(),
    ...attributes.map((column) => getColumnId(column)).toReversed(),
    ...statLabels.slice(0, MAIN_STAT_COUNT).toReversed(),
  ];
}

interface SeriesTableProps {
  table: TableState<Series>;
  metric: Metric;
  columns: AttributeColumn[];
  nowMs: number;
}

export function SeriesTable({ table, metric, columns, nowMs }: SeriesTableProps) {
  const statLabels = getStatLabels(metric.type);
  const hideOrder = getHideOrder(columns, statLabels);
  const attributeColumns = columns.map((column, i): Column<Series> => ({
    id: getColumnId(column),
    header: column.key,
    width: { grow: column.weight, min: MIN_ATTRIBUTE_WIDTH },
    hideOrder: i > 0 ? hideOrder.indexOf(getColumnId(column)) : undefined,
    cell(series) {
      const value = getCellValue(series, column);
      return (
        <Cell muted={value === "" || hasStopped(series, nowMs)}>
          {value === "" ? "-" : toOneLine(value)}
        </Cell>
      );
    },
  }));
  const statMetric = { ...metric, unit: removeCustomUnit(metric.unit) };
  const stats = table.rows.map((series) => formatSeriesStats(statMetric, series));
  const statColumns = statLabels.map((label): Column<Series> => ({
    id: label,
    header: label,
    width: Math.max(MIN_STAT_WIDTH, ...stats.map((stat) => Bun.stringWidth(stat[label] ?? ""))),
    align: "right",
    hideOrder: hideOrder.indexOf(label),
    cell(series) {
      return (
        <Cell muted={hasStopped(series, nowMs)}>
          {formatSeriesStats(statMetric, series)[label]}
        </Cell>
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
