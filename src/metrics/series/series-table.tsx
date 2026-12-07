import { Fragment } from "react";

import type { Metric } from "#metrics/metric.ts";
import type { Series } from "#metrics/series.ts";
import { Rows } from "#ui/table/rows.tsx";
import { Cell, Column, Row, TableHeader } from "#ui/table/table.tsx";
import type { Selection } from "#ui/table/use-selection.ts";

import { type AttributeColumn, cellValue } from "./series-columns.ts";
import { hasStopped, seriesStats, statLabels } from "./series-stats.ts";

const COLUMN_STAT_WIDTH = 10;

interface SeriesTableProps {
  selection: Selection<Series>;
  metric: Metric;
  columns: AttributeColumn[];
  now: number;
}

export function SeriesTable({ selection, metric, columns, now }: SeriesTableProps) {
  const columnGroups = [...Map.groupBy(columns, (column) => column.source)];

  return (
    <>
      <TableHeader>
        {columns.length === 0 && <Column grow={1}>Attributes</Column>}
        {columnGroups.map(([source, group]) => (
          <Fragment key={source}>
            {group.map(({ key, weight }) => (
              <Column key={key} grow={weight}>
                {key}
              </Column>
            ))}
          </Fragment>
        ))}
        {statLabels(metric.type).map((label) => (
          <Column key={label} width={COLUMN_STAT_WIDTH} align="right">
            {label}
          </Column>
        ))}
      </TableHeader>
      <Rows selection={selection}>
        {(row) => {
          const stats = seriesStats(metric, row);
          const stopped = hasStopped(row, now);
          return (
            <Row>
              {columns.length === 0 && (
                <Cell grow={1} muted>
                  none
                </Cell>
              )}
              {columnGroups.map(([source, group]) => (
                <Fragment key={source}>
                  {group.map((column) => (
                    <Cell key={column.key} grow={column.weight} muted={stopped}>
                      {cellValue(row, column)}
                    </Cell>
                  ))}
                </Fragment>
              ))}
              {stats.map((value, index) => (
                <Cell key={index} width={COLUMN_STAT_WIDTH} align="right" muted={stopped}>
                  {value}
                </Cell>
              ))}
            </Row>
          );
        }}
      </Rows>
    </>
  );
}
