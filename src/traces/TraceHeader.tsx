import { DetailsHeader, Id, Meta, Fact, Title } from "#ui/Details.tsx";
import { ServiceName } from "#ui/ServiceName.tsx";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { formatCount, formatShownCount } from "#utils/number.ts";
import { formatDuration, formatTime } from "#utils/time.ts";

import type { Span } from "./span.ts";
import { errorCount } from "./spanTree.ts";

interface TraceHeaderProps {
  traceId: string;
  root: Span;
  spans: Span[];
  matchCount?: number;
  durationMs: number;
}

export function TraceHeader({ traceId, root, spans, matchCount, durationMs }: TraceHeaderProps) {
  const errors = errorCount(spans);
  const startTime = spans.reduce(
    (start, span) => Math.min(start, span.start_time),
    root.start_time,
  );

  return (
    <>
      <DetailsHeader>
        <Title>{root.name}</Title>
        <Id>{traceId}</Id>
      </DetailsHeader>
      <Meta>
        {isDefined(root.service_name) && (
          <Fact>
            <ServiceName name={root.service_name} />
          </Fact>
        )}
        <Fact>{formatTime(startTime)}</Fact>
        <Fact>{formatShownCount(matchCount ?? spans.length, spans.length, "span")}</Fact>
        {errors > 0 && <Fact color={THEME.textError}>{formatCount(errors, "error")}</Fact>}
        <Fact>{formatDuration(durationMs)}</Fact>
      </Meta>
    </>
  );
}
