import { ServiceName } from "#ui/ServiceName.tsx";
import { Cell, createColumnHelper, Secondary, Table } from "#ui/table/Table.tsx";
import type { Table as TableInstance } from "#ui/table/useTable.ts";
import { isDefined } from "#utils/isDefined.ts";
import { collapseWhitespace } from "#utils/text.ts";
import { formatTime } from "#utils/time.ts";

import type { Log } from "./log.ts";
import { severityColor } from "./severityColor.ts";

const columnHelper = createColumnHelper<Log>();

const columns = [
  columnHelper.accessor("time", {
    header: "Time",
    size: 12,
    cell: (info) => {
      const time = info.getValue();
      return <Cell muted>{isDefined(time) && formatTime(time)}</Cell>;
    },
  }),
  columnHelper.accessor("severity", {
    header: "Severity",
    size: 8,
    cell: ({ getValue, row }) => (
      <Cell color={severityColor(getValue())}>{getValue() ?? row.item.severity_text}</Cell>
    ),
  }),
  columnHelper.accessor("service_name", {
    header: "Service",
    size: 18,
    hideOrder: 2,
    cell: (info) => {
      const serviceName = info.getValue();
      return <Cell muted>{isDefined(serviceName) && <ServiceName name={serviceName} />}</Cell>;
    },
  }),
  columnHelper.accessor("body", {
    header: "Body",
    minSize: 12,
    grow: 1,
    hideOrder: 1,
    cell: ({ getValue, row }) => {
      const body = getValue();
      const eventName = row.item.event_name;
      return (
        <Cell>
          {isDefined(eventName) && <Secondary>{eventName} </Secondary>}
          {isDefined(body) && collapseWhitespace(body)}
        </Cell>
      );
    },
  }),
];

interface LogTableProps {
  table: TableInstance<Log>;
}

export function LogTable({ table }: LogTableProps) {
  return <Table table={table} columns={columns} />;
}
