import { createServiceColumn } from "#ui/ServiceName.tsx";
import { Cell, CellText, type Column, Table } from "#ui/table/Table.tsx";
import type { TableState } from "#ui/table/useTable.ts";
import { formatTime } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";
import { toOneLine } from "#utils/text.ts";

import type { Log } from "./log.ts";
import { getSeverityColor } from "./severityColor.ts";

const COLUMNS: Column<Log>[] = [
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
      return (
        <Cell color={getSeverityColor(log.severity)}>{log.severity ?? log.severity_text}</Cell>
      );
    },
  },
  createServiceColumn({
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
          {isDefined(log.event_name) && <CellText muted>{log.event_name} </CellText>}
          {isDefined(log.body) && toOneLine(log.body)}
        </Cell>
      );
    },
  },
];

interface LogTableProps {
  table: TableState<Log>;
}

export function LogTable({ table }: LogTableProps) {
  return <Table table={table} columns={COLUMNS} />;
}
