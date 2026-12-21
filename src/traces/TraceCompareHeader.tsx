import { DetailsHeader, Info, Subtitle, Line, Title } from "#ui/Details.tsx";
import { ServiceName } from "#ui/ServiceName.tsx";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { formatInteger } from "#utils/number.ts";
import { shortId } from "#utils/text.ts";
import { formatDuration, formatOffset } from "#utils/time.ts";

import type { Span } from "./span.ts";
import { errorCount, traceDuration } from "./spanTree.ts";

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
  const beforeMs = traceDuration(beforeSpans);
  const afterMs = traceDuration(afterSpans);
  const beforeErrorCount = errorCount(beforeSpans);
  const afterErrorCount = errorCount(afterSpans);

  return (
    <>
      <DetailsHeader>
        <Title>{root.name}</Title>
        <Subtitle>
          {shortId(beforeId)} → {shortId(afterId)}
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
        <Info>{formatOffset(afterMs - beforeMs)}</Info>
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
