import { DetailsHeader, InfoText, Subtitle, InfoRow, Title } from "#ui/Details.tsx";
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
      <InfoRow>
        {isDefined(root.service_name) && (
          <InfoText>
            <ServiceName name={root.service_name} />
          </InfoText>
        )}
        <InfoText color={THEME.text}>
          {formatDuration(beforeMs)} → {formatDuration(afterMs)}
        </InfoText>
        <InfoText>{formatSignedDuration(afterMs - beforeMs)}</InfoText>
        <InfoText>
          {formatInteger(beforeSpans.length)} → {formatInteger(afterSpans.length)} spans
        </InfoText>
        {beforeErrorCount + afterErrorCount > 0 && (
          <InfoText color={THEME.textError}>
            {formatInteger(beforeErrorCount)} → {formatInteger(afterErrorCount)} errors
          </InfoText>
        )}
      </InfoRow>
    </>
  );
}
