import { COLUMN_SERVICE_WIDTH, COLUMN_SORT_ARROW_WIDTH, COLUMN_TIME_WIDTH } from "#ui/columns.ts";
import { ServiceName } from "#ui/ServiceName.tsx";
import { Cell, type Column, Table } from "#ui/table/Table.tsx";
import type { Selection } from "#ui/table/useSelection.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { formatDuration, formatTime } from "#utils/time.ts";

import type { Trace, TraceSort } from "./trace.ts";

const COLUMNS = {
  time: { title: "Time", width: COLUMN_TIME_WIDTH, sortBy: "start_time" },
  service: { title: "Service", width: COLUMN_SERVICE_WIDTH, hideOrder: 4 },
  name: { title: "Name", grow: 1, minWidth: 12, hideOrder: 1 },
  spans: {
    title: "Spans",
    width: 5 + COLUMN_SORT_ARROW_WIDTH,
    align: "right",
    sortBy: "span_count",
    hideOrder: 2,
  },
  errors: {
    title: "Errors",
    width: 6 + COLUMN_SORT_ARROW_WIDTH,
    align: "right",
    sortBy: "error_count",
    hideOrder: 3,
  },
  duration: {
    title: "Duration",
    width: 8 + COLUMN_SORT_ARROW_WIDTH,
    align: "right",
    sortBy: "duration_ms",
  },
} satisfies Record<string, Column<TraceSort["column"]>>;

interface TraceTableProps {
  selection: Selection<Trace>;
  sort: TraceSort;
}

export function TraceTable({ selection, sort }: TraceTableProps) {
  return (
    <Table selection={selection} columns={COLUMNS} sort={sort} halfPageKeys>
      {(trace) => ({
        time: <Cell muted>{formatTime(trace.start_time)}</Cell>,
        service: (
          <Cell muted>
            {isDefined(trace.service_name) && <ServiceName name={trace.service_name} />}
          </Cell>
        ),
        name: <Cell>{trace.name}</Cell>,
        spans: <Cell muted>{trace.span_count}</Cell>,
        errors: <Cell color={THEME.textError}>{trace.error_count > 0 && trace.error_count}</Cell>,
        duration: <Cell>{formatDuration(trace.duration_ms)}</Cell>,
      })}
    </Table>
  );
}
