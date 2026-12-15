import { ServiceName } from "#ui/ServiceName.tsx";
import { Cell, createColumnHelper, MutedText, Table } from "#ui/table/Table.tsx";
import type { Table as TableInstance } from "#ui/table/useTable.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { indent } from "#utils/text.ts";
import { formatDuration } from "#utils/time.ts";

import type { Span } from "./span.ts";
import { WaterfallBar, WaterfallScale } from "./WaterfallBar.tsx";

const columnHelper = createColumnHelper<Span>();

function isMuted(span: Span, highlighted: ReadonlySet<string> | undefined) {
  return isDefined(highlighted) && !highlighted.has(span.span_id);
}

function nameColor(span: Span, highlighted: ReadonlySet<string> | undefined) {
  if (isMuted(span, highlighted)) {
    return THEME.textMuted;
  }
  return span.is_error ? THEME.textError : undefined;
}

interface SpanWaterfallProps {
  table: TableInstance<Span>;
  traceDurationMs: number;
  hiddenCounts: ReadonlyMap<string, number>;
  highlighted: ReadonlySet<string> | undefined;
}

export function SpanWaterfall({
  table,
  traceDurationMs,
  hiddenCounts,
  highlighted,
}: SpanWaterfallProps) {
  const columns = [
    columnHelper.accessor("service_name", {
      header: "Service",
      size: 18,
      hideOrder: 2,
      cell: (info) => {
        const serviceName = info.getValue();
        return <Cell muted>{isDefined(serviceName) && <ServiceName name={serviceName} />}</Cell>;
      },
    }),
    columnHelper.accessor("name", {
      header: "Name",
      minSize: 12,
      grow: 2,
      cell: ({ getValue, row }) => {
        const span = row.item;
        const hidden = hiddenCounts.get(span.span_id);
        return (
          <Cell color={nameColor(span, highlighted)}>
            {indent(span.depth)}
            {getValue()}
            {isDefined(hidden) && <MutedText> +{hidden}</MutedText>}
          </Cell>
        );
      },
    }),
    columnHelper.accessor("duration_ms", {
      header: "Duration",
      size: 8,
      align: "right",
      cell: (info) => <Cell>{formatDuration(info.getValue())}</Cell>,
    }),
    columnHelper.display({
      id: "timeline",
      header: () => <WaterfallScale durationMs={traceDurationMs} />,
      minSize: 18,
      grow: 3,
      hideOrder: 1,
      cell: ({ row }) => (
        <WaterfallBar
          span={row.item}
          traceDurationMs={traceDurationMs}
          muted={isMuted(row.item, highlighted)}
        />
      ),
    }),
  ];

  return <Table table={table} columns={columns} />;
}
