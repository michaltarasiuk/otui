import { COLUMN_SERVICE_WIDTH, COLUMN_SORT_ARROW_WIDTH, COLUMN_TIME_WIDTH } from "#ui/columns.ts";
import { ServiceName } from "#ui/ServiceName.tsx";
import { Cell, type Column, Table } from "#ui/table/Table.tsx";
import type { Selection } from "#ui/table/useSelection.ts";
import { isDefined } from "#utils/isDefined.ts";
import { formatInteger } from "#utils/number.ts";
import { formatTime } from "#utils/time.ts";

import { type Metric, type MetricSort, typeLabel } from "./metric.ts";

const COLUMNS = {
  last_time: { title: "Time", width: COLUMN_TIME_WIDTH },
  service: { title: "Service", width: COLUMN_SERVICE_WIDTH, hideOrder: 3 },
  name: { title: "Name", grow: 1, minWidth: 12 },
  type: { title: "Type", width: 13, hideOrder: 2 },
  unit: { title: "Unit", width: 10, hideOrder: 1 },
  series_count: { title: "Series", width: 6 + COLUMN_SORT_ARROW_WIDTH, align: "right" },
} satisfies Record<string, Column>;

interface MetricTableProps {
  selection: Selection<Metric>;
  sort: MetricSort;
}

export function MetricTable({ selection, sort }: MetricTableProps) {
  return (
    <Table selection={selection} columns={COLUMNS} sort={sort}>
      {(metric) => ({
        last_time: <Cell muted>{formatTime(metric.last_time)}</Cell>,
        service: (
          <Cell muted>
            {isDefined(metric.service_name) && <ServiceName name={metric.service_name} />}
          </Cell>
        ),
        name: <Cell>{metric.name}</Cell>,
        type: <Cell muted>{typeLabel(metric.type)}</Cell>,
        unit: <Cell muted>{metric.unit}</Cell>,
        series_count: <Cell>{formatInteger(metric.series_count)}</Cell>,
      })}
    </Table>
  );
}
