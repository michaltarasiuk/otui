import { useSuspenseQuery } from "@tanstack/react-query";

import { useConnection } from "#query/ConnectionContext.ts";
import { LabeledRow } from "#ui/LabeledRow.tsx";
import { FullWidthBox } from "#ui/PaddedBox.tsx";
import { Section } from "#ui/Section.tsx";
import { Cell, CellText, type Column, TableRow } from "#ui/table/Table.tsx";
import type { TableState } from "#ui/table/useTable.ts";
import { Paragraph } from "#ui/Text.tsx";
import { THEME } from "#ui/theme.ts";
import { formatTime } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";

import type { Metric } from "./metric.ts";
import { exemplarsOptions } from "./metricQueries.ts";
import { formatMetricValue, removeCustomUnit } from "./metricValue.ts";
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
    return <Paragraph color={THEME.textError}>Failed to load exemplars</Paragraph>;
  }
  if (exemplars.length === 0) {
    return null;
  }

  const unit = removeCustomUnit(metric.unit);
  const columns: Column<Exemplar>[] = [
    {
      id: "exemplar",
      header: "Exemplar",
      width: { grow: 1 },
      cell(exemplar) {
        return (
          <LabeledRow
            label={
              <>
                <CellText muted>{formatTime(exemplar.time)}</CellText>
                {"  "}
                <CellText>{formatMetricValue(exemplar.value, unit)}</CellText>
              </>
            }
          >
            <Cell muted={!exemplar.is_trace_stored}>{getTraceLabel(exemplar)}</Cell>
          </LabeledRow>
        );
      },
    },
  ];

  return (
    <Section title="Exemplars">
      <FullWidthBox>
        {table.rows.map((exemplar, i) => (
          <TableRow
            key={table.getId(exemplar)}
            table={table}
            columns={columns}
            row={exemplar}
            index={i}
          />
        ))}
      </FullWidthBox>
    </Section>
  );
}
