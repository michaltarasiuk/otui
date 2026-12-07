import type { Trace, TraceSort } from "#traces/trace.ts";
import { COLUMN_SERVICE_WIDTH, COLUMN_SORT_ARROW_WIDTH, COLUMN_TIME_WIDTH } from "#ui/columns.ts";
import { ServiceName } from "#ui/service-name.tsx";
import { Rows } from "#ui/table/rows.tsx";
import { Cell, Column, Row, rowWidth, sortDirection, TableHeader } from "#ui/table/table.tsx";
import type { Selection } from "#ui/table/use-selection.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/is-defined.ts";
import { formatDuration, formatTime } from "#utils/time.ts";

const COLUMN_SPANS_WIDTH = 5 + COLUMN_SORT_ARROW_WIDTH;
const COLUMN_ERRORS_WIDTH = 6 + COLUMN_SORT_ARROW_WIDTH;
const COLUMN_DURATION_WIDTH = 8 + COLUMN_SORT_ARROW_WIDTH;
const COLUMN_NAME_MIN_WIDTH = 12;

const SERVICE_HIDDEN_BELOW = rowWidth([
  COLUMN_TIME_WIDTH,
  COLUMN_SERVICE_WIDTH,
  COLUMN_DURATION_WIDTH,
]);
const ERRORS_HIDDEN_BELOW = rowWidth([
  COLUMN_TIME_WIDTH,
  COLUMN_SERVICE_WIDTH,
  COLUMN_ERRORS_WIDTH,
  COLUMN_DURATION_WIDTH,
]);
const SPANS_HIDDEN_BELOW = rowWidth([
  COLUMN_TIME_WIDTH,
  COLUMN_SERVICE_WIDTH,
  COLUMN_SPANS_WIDTH,
  COLUMN_ERRORS_WIDTH,
  COLUMN_DURATION_WIDTH,
]);
const NAME_HIDDEN_BELOW = rowWidth([
  COLUMN_TIME_WIDTH,
  COLUMN_SERVICE_WIDTH,
  COLUMN_NAME_MIN_WIDTH,
  COLUMN_SPANS_WIDTH,
  COLUMN_ERRORS_WIDTH,
  COLUMN_DURATION_WIDTH,
]);

interface TraceTableProps {
  selection: Selection<Trace>;
  sort: TraceSort;
}

export function TraceTable({ selection, sort }: TraceTableProps) {
  return (
    <>
      <TableHeader>
        <Column width={COLUMN_TIME_WIDTH} sort={sortDirection(sort, "start_time")}>
          Time
        </Column>
        <Column width={COLUMN_SERVICE_WIDTH} hideBelow={SERVICE_HIDDEN_BELOW}>
          Service
        </Column>
        <Column grow={1} hideBelow={NAME_HIDDEN_BELOW}>
          Name
        </Column>
        <Column
          width={COLUMN_SPANS_WIDTH}
          align="right"
          hideBelow={SPANS_HIDDEN_BELOW}
          sort={sortDirection(sort, "span_count")}
        >
          Spans
        </Column>
        <Column
          width={COLUMN_ERRORS_WIDTH}
          align="right"
          hideBelow={ERRORS_HIDDEN_BELOW}
          sort={sortDirection(sort, "error_count")}
        >
          Errors
        </Column>
        <Column
          width={COLUMN_DURATION_WIDTH}
          align="right"
          sort={sortDirection(sort, "duration_ms")}
        >
          Duration
        </Column>
      </TableHeader>
      <Rows selection={selection} halfPageKeys>
        {(trace) => (
          <Row>
            <Cell width={COLUMN_TIME_WIDTH} muted>
              {formatTime(trace.start_time)}
            </Cell>
            <Cell width={COLUMN_SERVICE_WIDTH} hideBelow={SERVICE_HIDDEN_BELOW} muted>
              {isDefined(trace.service_name) && <ServiceName name={trace.service_name} />}
            </Cell>
            <Cell grow={1} hideBelow={NAME_HIDDEN_BELOW}>
              {trace.name}
            </Cell>
            <Cell width={COLUMN_SPANS_WIDTH} align="right" hideBelow={SPANS_HIDDEN_BELOW} muted>
              {trace.span_count}
            </Cell>
            <Cell
              width={COLUMN_ERRORS_WIDTH}
              align="right"
              hideBelow={ERRORS_HIDDEN_BELOW}
              color={THEME.textError}
            >
              {trace.error_count > 0 && trace.error_count}
            </Cell>
            <Cell width={COLUMN_DURATION_WIDTH} align="right">
              {formatDuration(trace.duration_ms)}
            </Cell>
          </Row>
        )}
      </Rows>
    </>
  );
}
