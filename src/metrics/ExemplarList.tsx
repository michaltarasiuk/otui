import { useSuspenseQuery } from "@tanstack/react-query";

import { useConnection } from "#query/ConnectionContext.ts";
import { Description } from "#ui/Details.tsx";
import { Section } from "#ui/Section.tsx";
import { Cell, type Column, TableRow } from "#ui/table/Table.tsx";
import type { TableState } from "#ui/table/useTable.ts";
import { THEME } from "#ui/theme.ts";
import { formatTime } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";

import type { Metric } from "./metric.ts";
import { exemplarsOptions } from "./metricQueries.ts";
import { formatMetricValue } from "./metricValue.ts";
import type { Exemplar } from "./series.ts";

function getTraceLabel({ trace_id, span_id, is_trace_stored }: Exemplar) {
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
  table: TableState<Exemplar>;
}

export function ExemplarList({ metric, seriesId, windowMs, table }: ExemplarListProps) {
  const connection = useConnection();
  const { data: exemplars, isError } = useSuspenseQuery(
    exemplarsOptions(connection, metric, seriesId, windowMs),
  );

  if (isError) {
    return <Description color={THEME.textError}>Failed to load exemplars</Description>;
  }
  if (exemplars.length === 0) {
    return null;
  }

  const columns: Column<Exemplar>[] = [
    {
      id: "time",
      header: "Time",
      width: 12,
      cell(exemplar) {
        return <Cell muted>{formatTime(exemplar.time)}</Cell>;
      },
    },
    {
      id: "value",
      header: "Value",
      width: 10,
      align: "right",
      cell(exemplar) {
        return <Cell>{formatMetricValue(exemplar.value, metric.unit)}</Cell>;
      },
    },
    {
      id: "trace",
      header: "Trace",
      width: { grow: 1 },
      cell(exemplar) {
        return <Cell muted={!exemplar.is_trace_stored}>{getTraceLabel(exemplar)}</Cell>;
      },
    },
  ];

  return (
    <Section title="Exemplars">
      {table.rows.map((exemplar, i) => (
        <TableRow
          key={table.getId(exemplar)}
          table={table}
          columns={columns}
          row={exemplar}
          index={i}
        />
      ))}
    </Section>
  );
}
