import { DetailsHeader, Info, Id, Meta, Title } from "#ui/Details.tsx";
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
  before: Span[];
  after: Span[];
}

export function TraceCompareHeader({
  beforeId,
  afterId,
  root,
  before,
  after,
}: TraceCompareHeaderProps) {
  const beforeMs = traceDuration(before);
  const afterMs = traceDuration(after);
  const beforeErrors = errorCount(before);
  const afterErrors = errorCount(after);

  return (
    <>
      <DetailsHeader>
        <Title>{root.name}</Title>
        <Id>
          {shortId(beforeId)} → {shortId(afterId)}
        </Id>
      </DetailsHeader>
      <Meta>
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
          {formatInteger(before.length)} → {formatInteger(after.length)} spans
        </Info>
        {beforeErrors + afterErrors > 0 && (
          <Info color={THEME.textError}>
            {formatInteger(beforeErrors)} → {formatInteger(afterErrors)} errors
          </Info>
        )}
      </Meta>
    </>
  );
}
