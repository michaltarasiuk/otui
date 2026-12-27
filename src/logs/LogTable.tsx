import { serviceColumn } from "#ui/ServiceName.tsx";
import { Cell, type Column, MutedText, Table } from "#ui/table/Table.tsx";
import type { TableState } from "#ui/table/useTable.ts";
import { formatTime } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";
import { collapseWhitespace } from "#utils/text.ts";

import type { Log } from "./log.ts";
import { severityColor } from "./severityColor.ts";

const columns: Column<Log>[] = [
  {
    id: "time",
    header: "Time",
    width: 12,
    cell(log) {
      return <Cell muted>{isDefined(log.time) && formatTime(log.time)}</Cell>;
    },
  },
  {
    id: "severity",
    header: "Severity",
    width: 8,
    cell(log) {
      return <Cell color={severityColor(log.severity)}>{log.severity ?? log.severity_text}</Cell>;
    },
  },
  serviceColumn({
    hideOrder: 2,
    getName(log) {
      return log.service_name;
    },
  }),
  {
    id: "body",
    header: "Body",
    width: { grow: 1, min: 12 },
    hideOrder: 1,
    cell(log) {
      return (
        <Cell>
          {isDefined(log.event_name) && <MutedText>{log.event_name} </MutedText>}
          {isDefined(log.body) && collapseWhitespace(log.body)}
        </Cell>
      );
    },
  },
];

interface LogTableProps {
  table: TableState<Log>;
}

export function LogTable({ table }: LogTableProps) {
  return <Table table={table} columns={columns} />;
}
