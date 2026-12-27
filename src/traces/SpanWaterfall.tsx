import { createServiceColumn } from "#ui/ServiceName.tsx";
import { Cell, type Column, MutedText, Table } from "#ui/table/Table.tsx";
import type { TableState } from "#ui/table/useTable.ts";
import { THEME } from "#ui/theme.ts";
import { formatDuration } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";

import type { Span } from "./span.ts";
import { WaterfallBar, WaterfallScale } from "./WaterfallBar.tsx";

function isMuted(span: Span, highlightedSpanIds: ReadonlySet<string> | undefined) {
  return isDefined(highlightedSpanIds) && !highlightedSpanIds.has(span.span_id);
}

function getNameColor(span: Span, highlightedSpanIds: ReadonlySet<string> | undefined) {
  if (isMuted(span, highlightedSpanIds)) {
    return THEME.textMuted;
  }
  return span.is_error ? THEME.textError : undefined;
}

interface SpanWaterfallProps {
  table: TableState<Span>;
  traceDurationMs: number;
  hiddenCounts: ReadonlyMap<string, number>;
  highlightedSpanIds: ReadonlySet<string> | undefined;
}

export function SpanWaterfall({
  table,
  traceDurationMs,
  hiddenCounts,
  highlightedSpanIds,
}: SpanWaterfallProps) {
  const columns: Column<Span>[] = [
    createServiceColumn({
      hideOrder: 2,
      getName(span) {
        return span.service_name;
      },
    }),
    {
      id: "name",
      header: "Name",
      width: { grow: 2, min: 12 },
      cell(span) {
        const hiddenCount = hiddenCounts.get(span.span_id);
        return (
          <Cell color={getNameColor(span, highlightedSpanIds)}>
            {"  ".repeat(span.depth)}
            {span.name}
            {isDefined(hiddenCount) && <MutedText> +{hiddenCount}</MutedText>}
          </Cell>
        );
      },
    },
    {
      id: "duration_ms",
      header: "Duration",
      width: 8,
      align: "right",
      cell(span) {
        return <Cell>{formatDuration(span.duration_ms)}</Cell>;
      },
    },
    {
      id: "timeline",
      header: <WaterfallScale durationMs={traceDurationMs} />,
      width: { grow: 3, min: 18 },
      hideOrder: 1,
      cell(span) {
        return (
          <WaterfallBar
            span={span}
            traceDurationMs={traceDurationMs}
            muted={isMuted(span, highlightedSpanIds)}
          />
        );
      },
    },
  ];

  return <Table table={table} columns={columns} />;
}
