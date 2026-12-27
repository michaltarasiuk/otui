import { Header } from "#ui/Header.tsx";
import { ServiceName } from "#ui/ServiceName.tsx";
import { Text } from "#ui/Text.tsx";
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
    <Header title={root.name} subtitle={traceId}>
      {isDefined(root.service_name) && (
        <Text>
          <ServiceName name={root.service_name} />
        </Text>
      )}
      <Text>{formatTime(startTime)}</Text>
      <Text>{formatFilteredCount(matchCount ?? spans.length, spans.length, "span")}</Text>
      {errorCount > 0 && <Text color={THEME.textError}>{formatCount(errorCount, "error")}</Text>}
      <Text>{formatDuration(durationMs)}</Text>
    </Header>
  );
}
