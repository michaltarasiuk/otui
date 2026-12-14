import { COLUMN_SERVICE_WIDTH } from "#ui/columns.ts";
import { ServiceName } from "#ui/ServiceName.tsx";
import { Cell, type Column, Secondary, Table } from "#ui/table/Table.tsx";
import type { Selection } from "#ui/table/useSelection.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { indent } from "#utils/text.ts";
import { formatDuration } from "#utils/time.ts";

import type { Span } from "./span.ts";
import { WaterfallBar, WaterfallScale } from "./WaterfallBar.tsx";

function isMuted(span: Span, highlighted: ReadonlySet<string> | undefined) {
  return isDefined(highlighted) && !highlighted.has(span.span_id);
}

function nameColor(span: Span, highlighted: ReadonlySet<string> | undefined) {
  if (isMuted(span, highlighted)) {
    return THEME.textMuted;
  }
  return span.is_error ? THEME.textError : THEME.text;
}

interface SpanWaterfallProps {
  selection: Selection<Span>;
  traceDurationMs: number;
  hiddenCounts: ReadonlyMap<string, number>;
  highlighted: ReadonlySet<string> | undefined;
}

export function SpanWaterfall({
  selection,
  traceDurationMs,
  hiddenCounts,
  highlighted,
}: SpanWaterfallProps) {
  const columns = {
    service: { title: "Service", width: COLUMN_SERVICE_WIDTH, hideOrder: 2 },
    name: { title: "Name", grow: 2, minWidth: 12 },
    duration: { title: "Duration", width: 8, align: "right" },
    timeline: {
      title: <WaterfallScale durationMs={traceDurationMs} />,
      grow: 3,
      minWidth: 18,
      hideOrder: 1,
    },
  } satisfies Record<string, Column>;

  return (
    <Table selection={selection} columns={columns}>
      {(span) => {
        const hidden = hiddenCounts.get(span.span_id);
        return {
          service: (
            <Cell muted>
              {isDefined(span.service_name) && <ServiceName name={span.service_name} />}
            </Cell>
          ),
          name: (
            <Cell color={nameColor(span, highlighted)}>
              {indent(span.depth)}
              {span.name}
              {isDefined(hidden) && <Secondary> +{hidden}</Secondary>}
            </Cell>
          ),
          duration: <Cell>{formatDuration(span.duration_ms)}</Cell>,
          timeline: (
            <WaterfallBar
              span={span}
              traceDurationMs={traceDurationMs}
              muted={isMuted(span, highlighted)}
            />
          ),
        };
      }}
    </Table>
  );
}
