import { type Metric, type MetricSort, typeLabel } from "#metrics/metric.ts";
import { COLUMN_SERVICE_WIDTH, COLUMN_SORT_ARROW_WIDTH, COLUMN_TIME_WIDTH } from "#ui/columns.ts";
import { ServiceName } from "#ui/service-name.tsx";
import { Rows } from "#ui/table/rows.tsx";
import { Cell, Column, Row, rowWidth, sortDirection, TableHeader } from "#ui/table/table.tsx";
import type { Selection } from "#ui/table/use-selection.ts";
import { isDefined } from "#utils/is-defined.ts";
import { formatInteger } from "#utils/number.ts";
import { formatTime } from "#utils/time.ts";

const COLUMN_TYPE_WIDTH = 13;
const COLUMN_UNIT_WIDTH = 10;
const COLUMN_SERIES_WIDTH = 6 + COLUMN_SORT_ARROW_WIDTH;
const COLUMN_NAME_MIN_WIDTH = 12;

const SERVICE_HIDDEN_BELOW = rowWidth([
  COLUMN_TIME_WIDTH,
  COLUMN_SERVICE_WIDTH,
  COLUMN_NAME_MIN_WIDTH,
  COLUMN_SERIES_WIDTH,
]);
const TYPE_HIDDEN_BELOW = rowWidth([
  COLUMN_TIME_WIDTH,
  COLUMN_SERVICE_WIDTH,
  COLUMN_NAME_MIN_WIDTH,
  COLUMN_TYPE_WIDTH,
  COLUMN_SERIES_WIDTH,
]);
const UNIT_HIDDEN_BELOW = rowWidth([
  COLUMN_TIME_WIDTH,
  COLUMN_SERVICE_WIDTH,
  COLUMN_NAME_MIN_WIDTH,
  COLUMN_TYPE_WIDTH,
  COLUMN_UNIT_WIDTH,
  COLUMN_SERIES_WIDTH,
]);

interface MetricTableProps {
  selection: Selection<Metric>;
  sort: MetricSort;
}

export function MetricTable({ selection, sort }: MetricTableProps) {
  return (
    <>
      <TableHeader>
        <Column width={COLUMN_TIME_WIDTH} sort={sortDirection(sort, "last_time")}>
          Time
        </Column>
        <Column width={COLUMN_SERVICE_WIDTH} hideBelow={SERVICE_HIDDEN_BELOW}>
          Service
        </Column>
        <Column grow={1} sort={sortDirection(sort, "name")}>
          Name
        </Column>
        <Column width={COLUMN_TYPE_WIDTH} hideBelow={TYPE_HIDDEN_BELOW}>
          Type
        </Column>
        <Column width={COLUMN_UNIT_WIDTH} hideBelow={UNIT_HIDDEN_BELOW}>
          Unit
        </Column>
        <Column
          width={COLUMN_SERIES_WIDTH}
          align="right"
          sort={sortDirection(sort, "series_count")}
        >
          Series
        </Column>
      </TableHeader>
      <Rows selection={selection}>
        {(metric) => (
          <Row>
            <Cell width={COLUMN_TIME_WIDTH} muted>
              {formatTime(metric.last_time)}
            </Cell>
            <Cell width={COLUMN_SERVICE_WIDTH} hideBelow={SERVICE_HIDDEN_BELOW} muted>
              {isDefined(metric.service_name) && <ServiceName name={metric.service_name} />}
            </Cell>
            <Cell grow={1}>{metric.name}</Cell>
            <Cell width={COLUMN_TYPE_WIDTH} hideBelow={TYPE_HIDDEN_BELOW} muted>
              {typeLabel(metric.type)}
            </Cell>
            <Cell width={COLUMN_UNIT_WIDTH} hideBelow={UNIT_HIDDEN_BELOW} muted>
              {metric.unit}
            </Cell>
            <Cell width={COLUMN_SERIES_WIDTH} align="right">
              {formatInteger(metric.series_count)}
            </Cell>
          </Row>
        )}
      </Rows>
    </>
  );
}
