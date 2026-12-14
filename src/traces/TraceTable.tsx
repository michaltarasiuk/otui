import { COLUMN_SERVICE_WIDTH, COLUMN_SORT_ARROW_WIDTH, COLUMN_TIME_WIDTH } from "#ui/columns.ts";
import { ServiceName } from "#ui/ServiceName.tsx";
import { Cell, type Column, Table } from "#ui/table/Table.tsx";
import type { Selection } from "#ui/table/useSelection.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { formatDuration, formatTime } from "#utils/time.ts";

import type { Trace, TraceSort } from "./trace.ts";

const COLUMNS = {
  start_time: { title: "Time", width: COLUMN_TIME_WIDTH },
  service: { title: "Service", width: COLUMN_SERVICE_WIDTH, hideOrder: 4 },
  name: { title: "Name", grow: 1, minWidth: 12, hideOrder: 1 },
  span_count: { title: "Spans", width: 5 + COLUMN_SORT_ARROW_WIDTH, align: "right", hideOrder: 2 },
  error_count: {
    title: "Errors",
    width: 6 + COLUMN_SORT_ARROW_WIDTH,
    align: "right",
    hideOrder: 3,
  },
  duration_ms: { title: "Duration", width: 8 + COLUMN_SORT_ARROW_WIDTH, align: "right" },
} satisfies Record<string, Column>;

interface TraceTableProps {
  selection: Selection<Trace>;
  sort: TraceSort;
}

export function TraceTable({ selection, sort }: TraceTableProps) {
  return (
    <Table selection={selection} columns={COLUMNS} sort={sort} halfPageKeys>
      {(trace) => ({
        start_time: <Cell muted>{formatTime(trace.start_time)}</Cell>,
        service: (
          <Cell muted>
            {isDefined(trace.service_name) && <ServiceName name={trace.service_name} />}
          </Cell>
        ),
        name: <Cell>{trace.name}</Cell>,
        span_count: <Cell muted>{trace.span_count}</Cell>,
        error_count: (
          <Cell color={THEME.textError}>{trace.error_count > 0 && trace.error_count}</Cell>
        ),
        duration_ms: <Cell>{formatDuration(trace.duration_ms)}</Cell>,
      })}
    </Table>
  );
}
