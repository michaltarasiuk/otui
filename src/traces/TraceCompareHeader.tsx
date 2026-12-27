import { DetailsHeader, Info, Subtitle, Line, Title } from "#ui/Details.tsx";
import { ServiceName } from "#ui/ServiceName.tsx";
import { THEME } from "#ui/theme.ts";
import { formatInteger, shortenId, formatDuration, formatSignedDuration } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";

import type { Span } from "./span.ts";
import { getErrorCount, getTraceDuration } from "./spanTree.ts";

interface TraceCompareHeaderProps {
  beforeId: string;
  afterId: string;
  root: Span;
  beforeSpans: Span[];
  afterSpans: Span[];
}

export function TraceCompareHeader({
  beforeId,
  afterId,
  root,
  beforeSpans,
  afterSpans,
}: TraceCompareHeaderProps) {
  const beforeMs = getTraceDuration(beforeSpans);
  const afterMs = getTraceDuration(afterSpans);
  const beforeErrorCount = getErrorCount(beforeSpans);
  const afterErrorCount = getErrorCount(afterSpans);

  return (
    <>
      <DetailsHeader>
        <Title>{root.name}</Title>
        <Subtitle>
          {shortenId(beforeId)} → {shortenId(afterId)}
        </Subtitle>
      </DetailsHeader>
      <Line>
        {isDefined(root.service_name) && (
          <Info>
            <ServiceName name={root.service_name} />
          </Info>
        )}
        <Info color={THEME.text}>
          {formatDuration(beforeMs)} → {formatDuration(afterMs)}
        </Info>
        <Info>{formatSignedDuration(afterMs - beforeMs)}</Info>
        <Info>
          {formatInteger(beforeSpans.length)} → {formatInteger(afterSpans.length)} spans
        </Info>
        {beforeErrorCount + afterErrorCount > 0 && (
          <Info color={THEME.textError}>
            {formatInteger(beforeErrorCount)} → {formatInteger(afterErrorCount)} errors
          </Info>
        )}
      </Line>
    </>
  );
}
