import { DetailsHeader, Subtitle, Meta, Info, Title } from "#ui/Details.tsx";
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
        <Subtitle>{traceId}</Subtitle>
      </DetailsHeader>
      <Meta>
        {isDefined(root.service_name) && (
          <Info>
            <ServiceName name={root.service_name} />
          </Info>
        )}
        <Info>{formatTime(startTime)}</Info>
        <Info>{formatShownCount(matchCount ?? spans.length, spans.length, "span")}</Info>
        {errors > 0 && <Info color={THEME.textError}>{formatCount(errors, "error")}</Info>}
        <Info>{formatDuration(durationMs)}</Info>
      </Meta>
    </>
  );
}
