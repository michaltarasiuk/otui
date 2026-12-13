import { COLUMN_SERVICE_WIDTH } from "#ui/columns.ts";
import { ServiceName } from "#ui/ServiceName.tsx";
import { Rows } from "#ui/table/Rows.tsx";
import {
  Cell,
  Column,
  Row,
  rowWidth,
  Secondary,
  TableHeader,
  useIsShown,
} from "#ui/table/Table.tsx";
import type { Selection } from "#ui/table/useSelection.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { indent } from "#utils/text.ts";
import { formatDuration } from "#utils/time.ts";

import type { Span } from "./span.ts";
import { WaterfallBar, WaterfallScale } from "./WaterfallBar.tsx";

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
  const isTimelineShown = useIsShown(TIMELINE_HIDDEN_BELOW);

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
        {isTimelineShown && (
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
              <Cell grow={COLUMN_NAME_GROW} color={nameColor(span, highlighted)}>
                {indent(span.depth)}
                {span.name}
                {isDefined(hidden) && <Secondary> +{hidden}</Secondary>}
              </Cell>
              <Cell width={COLUMN_DURATION_WIDTH} align="right">
                {formatDuration(span.duration_ms)}
              </Cell>
              {isTimelineShown && (
                <WaterfallBar
                  grow={COLUMN_TIMELINE_GROW}
                  span={span}
                  traceDurationMs={traceDurationMs}
                  muted={isMuted(span, highlighted)}
                />
              )}
            </Row>
          );
        }}
      </Rows>
    </>
  );
}
