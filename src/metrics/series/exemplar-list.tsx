import { useSuspenseQuery } from "@tanstack/react-query";

import { seriesExemplarsQuery } from "#metrics/metric-queries.ts";
import { formatMetricValue } from "#metrics/metric-value.ts";
import type { Metric } from "#metrics/metric.ts";
import type { Exemplar } from "#metrics/series.ts";
import { useConnection } from "#query/connection.ts";
import { COLUMN_TIME_WIDTH } from "#ui/columns.ts";
import { Description } from "#ui/details.tsx";
import { Section } from "#ui/section.tsx";
import { Selectable } from "#ui/table/rows.tsx";
import { Cell, Row } from "#ui/table/table.tsx";
import type { Selection } from "#ui/table/use-selection.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/is-defined.ts";
import { formatTime } from "#utils/time.ts";

const COLUMN_VALUE_WIDTH = 10;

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
          <Row>
            <Cell width={COLUMN_TIME_WIDTH} muted>
              {formatTime(exemplar.time)}
            </Cell>
            <Cell width={COLUMN_VALUE_WIDTH} align="right">
              {formatMetricValue(exemplar.value, metric.unit)}
            </Cell>
            <Cell grow={1} muted={!exemplar.has_trace}>
              {traceLabel(exemplar)}
            </Cell>
          </Row>
        </Selectable>
      ))}
    </Section>
  );
}
