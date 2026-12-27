import { DetailsHeader, Subtitle, InfoRow, InfoText, Title } from "#ui/Details.tsx";
import { ServiceName } from "#ui/ServiceName.tsx";
import { THEME } from "#ui/theme.ts";
import { formatCount, formatFilteredCount, formatDuration, formatTime } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";

import type { Span } from "./span.ts";
import { getErrorCount } from "./spanTree.ts";

interface TraceHeaderProps {
  traceId: string;
  root: Span;
  spans: Span[];
  matchCount?: number;
  durationMs: number;
}

export function TraceHeader({ traceId, root, spans, matchCount, durationMs }: TraceHeaderProps) {
  const errorCount = getErrorCount(spans);
  const startTime = spans.reduce((acc, span) => Math.min(acc, span.start_time), root.start_time);

  return (
    <>
      <DetailsHeader>
        <Title>{root.name}</Title>
        <Subtitle>{traceId}</Subtitle>
      </DetailsHeader>
      <InfoRow>
        {isDefined(root.service_name) && (
          <InfoText>
            <ServiceName name={root.service_name} />
          </InfoText>
        )}
        <InfoText>{formatTime(startTime)}</InfoText>
        <InfoText>{formatFilteredCount(matchCount ?? spans.length, spans.length, "span")}</InfoText>
        {errorCount > 0 && (
          <InfoText color={THEME.textError}>{formatCount(errorCount, "error")}</InfoText>
        )}
        <InfoText>{formatDuration(durationMs)}</InfoText>
      </InfoRow>
    </>
  );
}
