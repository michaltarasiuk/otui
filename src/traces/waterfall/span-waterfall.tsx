import type { Span } from "#traces/span.ts";
import { COLUMN_SERVICE_WIDTH } from "#ui/columns.ts";
import { ServiceName } from "#ui/service-name.tsx";
import { Rows } from "#ui/table/rows.tsx";
import { Cell, Column, Row, rowWidth, Secondary, TableHeader, useShown } from "#ui/table/table.tsx";
import type { Selection } from "#ui/table/use-selection.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/is-defined.ts";
import { indent } from "#utils/text.ts";
import { formatDuration } from "#utils/time.ts";

import { WaterfallBar, WaterfallScale } from "./waterfall-bar.tsx";

const COLUMN_NAME_GROW = 2;
const COLUMN_DURATION_WIDTH = 8;
const COLUMN_TIMELINE_GROW = 3;
const COLUMN_NAME_MIN_WIDTH = 12;
const COLUMN_TIMELINE_MIN_WIDTH = 18;

const SERVICE_HIDDEN_BELOW = rowWidth([
  COLUMN_SERVICE_WIDTH,
  COLUMN_NAME_MIN_WIDTH,
  COLUMN_DURATION_WIDTH,
]);
const TIMELINE_HIDDEN_BELOW = rowWidth([
  COLUMN_SERVICE_WIDTH,
  COLUMN_NAME_MIN_WIDTH,
  COLUMN_DURATION_WIDTH,
  COLUMN_TIMELINE_MIN_WIDTH,
]);

interface SpanWaterfallProps {
  selection: Selection<Span>;
  traceDurationMs: number;
  hiddenCounts: ReadonlyMap<string, number>;
  highlighted: ReadonlySet<string> | null;
}

export function SpanWaterfall({
  selection,
  traceDurationMs,
  hiddenCounts,
  highlighted,
}: SpanWaterfallProps) {
  const timelineShown = useShown(TIMELINE_HIDDEN_BELOW);

  function muted(span: Span) {
    return isDefined(highlighted) && !highlighted.has(span.span_id);
  }

  function nameColor(span: Span) {
    if (muted(span)) {
      return THEME.textMuted;
    }
    return span.is_error ? THEME.textError : THEME.text;
  }

  return (
    <>
      <TableHeader>
        <Column width={COLUMN_SERVICE_WIDTH} hideBelow={SERVICE_HIDDEN_BELOW}>
          Service
        </Column>
        <Column grow={COLUMN_NAME_GROW}>Name</Column>
        <Column width={COLUMN_DURATION_WIDTH} align="right">
          Duration
        </Column>
        {timelineShown && (
          <WaterfallScale grow={COLUMN_TIMELINE_GROW} durationMs={traceDurationMs} />
        )}
      </TableHeader>
      <Rows selection={selection}>
        {(span) => {
          const hidden = hiddenCounts.get(span.span_id);
          return (
            <Row>
              <Cell width={COLUMN_SERVICE_WIDTH} hideBelow={SERVICE_HIDDEN_BELOW} muted>
                {isDefined(span.service_name) && <ServiceName name={span.service_name} />}
              </Cell>
              <Cell grow={COLUMN_NAME_GROW} color={nameColor(span)}>
                {indent(span.depth)}
                {span.name}
                {isDefined(hidden) && <Secondary> +{hidden}</Secondary>}
              </Cell>
              <Cell width={COLUMN_DURATION_WIDTH} align="right">
                {formatDuration(span.duration_ms)}
              </Cell>
              {timelineShown && (
                <WaterfallBar
                  grow={COLUMN_TIMELINE_GROW}
                  span={span}
                  traceDurationMs={traceDurationMs}
                  muted={muted(span)}
                />
              )}
            </Row>
          );
        }}
      </Rows>
    </>
  );
}
