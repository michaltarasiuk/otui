import { COLUMN_SERVICE_WIDTH, COLUMN_TIME_WIDTH } from "#ui/columns.ts";
import { ServiceName } from "#ui/ServiceName.tsx";
import { Cell, type Column, Secondary, Table } from "#ui/table/Table.tsx";
import type { Selection } from "#ui/table/useSelection.ts";
import { isDefined } from "#utils/isDefined.ts";
import { collapseWhitespace } from "#utils/text.ts";
import { formatTime } from "#utils/time.ts";

import type { Log } from "./log.ts";
import { severityColor } from "./severityColor.ts";

const COLUMNS = {
  time: { title: "Time", width: COLUMN_TIME_WIDTH },
  severity: { title: "Severity", width: 8 },
  service: { title: "Service", width: COLUMN_SERVICE_WIDTH, hideOrder: 2 },
  body: { title: "Body", grow: 1, minWidth: 12, hideOrder: 1 },
} satisfies Record<string, Column>;

interface LogTableProps {
  selection: Selection<Log>;
}

export function LogTable({ selection }: LogTableProps) {
  return (
    <Table selection={selection} columns={COLUMNS}>
      {(log) => ({
        time: <Cell muted>{isDefined(log.time) && formatTime(log.time)}</Cell>,
        severity: (
          <Cell color={severityColor(log.severity)}>{log.severity ?? log.severity_text}</Cell>
        ),
        service: (
          <Cell muted>
            {isDefined(log.service_name) && <ServiceName name={log.service_name} />}
          </Cell>
        ),
        body: (
          <Cell>
            {isDefined(log.event_name) && <Secondary>{log.event_name} </Secondary>}
            {isDefined(log.body) && collapseWhitespace(log.body)}
          </Cell>
        ),
      })}
    </Table>
  );
}
