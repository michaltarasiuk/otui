import { Header } from "#ui/Header.tsx";
import { ServiceName } from "#ui/ServiceName.tsx";
import { Text } from "#ui/Text.tsx";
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
    <Header title={root.name} subtitle={`${shortenId(beforeId)} → ${shortenId(afterId)}`}>
      {isDefined(root.service_name) && (
        <Text>
          <ServiceName name={root.service_name} />
        </Text>
      )}
      <Text color={THEME.text}>
        {formatDuration(beforeMs)} → {formatDuration(afterMs)}
      </Text>
      <Text>{formatSignedDuration(afterMs - beforeMs)}</Text>
      <Text>
        {formatInteger(beforeSpans.length)} → {formatInteger(afterSpans.length)} spans
      </Text>
      {beforeErrorCount + afterErrorCount > 0 && (
        <Text color={THEME.textError}>
          {formatInteger(beforeErrorCount)} → {formatInteger(afterErrorCount)} errors
        </Text>
      )}
    </Header>
  );
}
