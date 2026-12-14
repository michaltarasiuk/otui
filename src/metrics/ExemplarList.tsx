import { useSuspenseQuery } from "@tanstack/react-query";

import { useConnection } from "#query/ConnectionContext.ts";
import { COLUMN_TIME_WIDTH } from "#ui/columns.ts";
import { Description } from "#ui/Details.tsx";
import { Section } from "#ui/Section.tsx";
import { Selectable } from "#ui/table/Rows.tsx";
import { Cell, type Column, Row } from "#ui/table/Table.tsx";
import type { Selection } from "#ui/table/useSelection.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { formatTime } from "#utils/time.ts";

import type { Metric } from "./metric.ts";
import { seriesExemplarsQuery } from "./metricQueries.ts";
import { formatMetricValue } from "./metricValue.ts";
import type { Exemplar } from "./series.ts";

const COLUMNS = {
  time: { title: "Time", width: COLUMN_TIME_WIDTH },
  value: { title: "Value", width: 10, align: "right" },
  trace: { title: "Trace", grow: 1 },
} satisfies Record<string, Column>;

function traceLabel({ trace_id, span_id, has_trace }: Exemplar) {
  if (!isDefined(trace_id)) {
    return "no trace";
  }
  const ids = `${trace_id} ${span_id ?? ""}`.trim();
  return has_trace ? ids : `${ids} (not stored)`;
}

interface ExemplarListProps {
  metric: Metric;
  seriesId: string;
  windowMs: number | undefined;
  selection: Selection<Exemplar>;
}

export function ExemplarList({ metric, seriesId, windowMs, selection }: ExemplarListProps) {
  const connection = useConnection();
  const { data: exemplars, isError } = useSuspenseQuery(
    seriesExemplarsQuery(connection, metric, seriesId, windowMs),
  );

  if (isError) {
    return <Description color={THEME.textError}>Failed to load exemplars</Description>;
  }
  if (exemplars.length === 0) {
    return null;
  }

  return (
    <Section title="Exemplars">
      {exemplars.map((exemplar) => (
        <Selectable key={exemplar.exemplar_id} selection={selection} item={exemplar}>
          <Row columns={COLUMNS}>
            {{
              time: <Cell muted>{formatTime(exemplar.time)}</Cell>,
              value: <Cell>{formatMetricValue(exemplar.value, metric.unit)}</Cell>,
              trace: <Cell muted={!exemplar.has_trace}>{traceLabel(exemplar)}</Cell>,
            }}
          </Row>
        </Selectable>
      ))}
    </Section>
  );
}
