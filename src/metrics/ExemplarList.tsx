import { useSuspenseQuery } from "@tanstack/react-query";

import { useConnection } from "#query/ConnectionContext.ts";
import { Description } from "#ui/Details.tsx";
import { Section } from "#ui/Section.tsx";
import { Cell, createColumnHelper, TableRow } from "#ui/table/Table.tsx";
import type { Table } from "#ui/table/useTable.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { formatTime } from "#utils/time.ts";

import type { Metric } from "./metric.ts";
import { exemplarsQuery } from "./metricQueries.ts";
import { formatMetricValue } from "./metricValue.ts";
import type { Exemplar } from "./series.ts";

const columnHelper = createColumnHelper<Exemplar>();

function traceLabel({ trace_id, span_id, is_trace_stored }: Exemplar) {
  if (!isDefined(trace_id)) {
    return "no trace";
  }
  const ids = `${trace_id} ${span_id ?? ""}`.trim();
  return is_trace_stored ? ids : `${ids} (not stored)`;
}

interface ExemplarListProps {
  metric: Metric;
  seriesId: string;
  windowMs: number | undefined;
  table: Table<Exemplar>;
}

export function ExemplarList({ metric, seriesId, windowMs, table }: ExemplarListProps) {
  const connection = useConnection();
  const { data: exemplars, isError } = useSuspenseQuery(
    exemplarsQuery(connection, metric, seriesId, windowMs),
  );

  if (isError) {
    return <Description color={THEME.textError}>Failed to load exemplars</Description>;
  }
  if (exemplars.length === 0) {
    return null;
  }

  const columns = [
    columnHelper.accessor("time", {
      header: "Time",
      size: 12,
      cell: (info) => <Cell muted>{formatTime(info.getValue())}</Cell>,
    }),
    columnHelper.accessor("value", {
      header: "Value",
      size: 10,
      align: "right",
      cell: (info) => <Cell>{formatMetricValue(info.getValue(), metric.unit)}</Cell>,
    }),
    columnHelper.display({
      id: "trace",
      header: "Trace",
      grow: 1,
      cell: ({ row }) => <Cell muted={!row.item.is_trace_stored}>{traceLabel(row.item)}</Cell>,
    }),
  ];

  return (
    <Section title="Exemplars">
      {table.rows.map((row) => (
        <TableRow key={row.id} columns={columns} row={row} />
      ))}
    </Section>
  );
}
