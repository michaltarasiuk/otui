import type { ScrollBoxRenderable } from "@opentui/core";
import { useQuery, useSuspenseQueries } from "@tanstack/react-query";
import { useDeferredValue, useRef, useState } from "react";

import { useConnection } from "#query/ConnectionContext.ts";
import { CopyKey } from "#ui/keys/Clipboard.tsx";
import { FocusScope } from "#ui/keys/Focus.tsx";
import { ErrorKeys, Key, KeyHints, ListKeys, StepKeys } from "#ui/keys/KeyHints.tsx";
import { Region, RegionKeys, useRegions } from "#ui/keys/Region.tsx";
import { PageBody } from "#ui/PageBody.tsx";
import { PageHeader } from "#ui/PageHeader.tsx";
import { Placeholder } from "#ui/Placeholder.tsx";
import { ScrollKeys } from "#ui/ScrollBox.tsx";
import { SearchInput } from "#ui/search/SearchInput.tsx";
import { SearchKeys } from "#ui/search/SearchKeys.tsx";
import { useSearchField } from "#ui/search/useSearchField.ts";
import { Split } from "#ui/Split.tsx";
import { useSelection } from "#ui/table/useSelection.ts";
import { around } from "#utils/cycle.ts";
import { isDefined } from "#utils/isDefined.ts";
import { toggle } from "#utils/set.ts";

import { canOpenLink, LinkList, linkKey } from "./LinkList.tsx";
import { MarkKeys } from "./MarkKeys.tsx";
import type { Span, SpanLink } from "./span.ts";
import { SpanDetails } from "./SpanDetails.tsx";
import {
  criticalPath,
  descendantCount,
  unfoldTo,
  hiddenCounts,
  traceDuration,
  shownSpans,
} from "./spanTree.ts";
import { SpanWaterfall } from "./SpanWaterfall.tsx";
import { TraceHeader } from "./TraceHeader.tsx";
import { useTraceMark } from "./TraceMarkContext.tsx";
import { spanContentQuery, spanMatchesQuery, traceSpansQuery } from "./traceQueries.ts";

interface WaterfallPageProps {
  traceId: string;
  spanId: string | null;
  onBack: () => void;
  onCompare: (before: string, after: string) => void;
  onOpenLogs: (spanId?: string) => void;
  onOpenTrace: (traceId: string, spanId: string) => void;
}

export function WaterfallPage({
  traceId,
  spanId,
  onBack,
  onCompare,
  onOpenLogs,
  onOpenTrace,
}: WaterfallPageProps) {
  const connection = useConnection();
  const { marked, mark, unmark } = useTraceMark();
  const search = useSearchField();
  const [isJumping, setIsJumping] = useState(false);
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const [showCriticalPath, setShowCriticalPath] = useState(false);
  const detailsRef = useRef<ScrollBoxRenderable>(null);

  const [traceSpans, spanMatches] = useSuspenseQueries({
    queries: [
      traceSpansQuery(connection, traceId),
      spanMatchesQuery(connection, traceId, search.deferredText),
    ],
  });
  const { data: spans } = traceSpans;
  const { data: matches } = spanMatches;
  const [root] = spans;
  const durationMs = traceDuration(spans);
  const criticalPathSpans = showCriticalPath ? criticalPath(spans) : undefined;
  const highlighted =
    isDefined(criticalPathSpans) && isDefined(matches)
      ? criticalPathSpans.intersection(matches)
      : (criticalPathSpans ?? matches);

  const shown = shownSpans(spans, folded);
  const selection = useSelection(shown, (span) => span.span_id, spanId ?? undefined);
  const { selected } = selection;
  const deferredSelected = useDeferredValue(selected);

  function selectSpan(spanId: string) {
    setFolded((prevFolded) => unfoldTo(spans, prevFolded, spanId));
    selection.select(spanId);
  }

  function selectFirstMatch(candidates: Span[]) {
    const match = candidates.find((span) => matches?.has(span.span_id) === true);
    if (isDefined(match)) {
      selectSpan(match.span_id);
    }
  }

  if (isJumping && search.deferredText === search.text && isDefined(selected)) {
    setIsJumping(false);
    selectFirstMatch([selected, ...around(spans, selected, 1)]);
  }

  const selectedSpanId = deferredSelected?.span_id;
  const spanContentOptions = spanContentQuery(connection, traceId, selectedSpanId);
  const spanContent = useQuery({ ...spanContentOptions, enabled: isDefined(selectedSpanId) });
  const links = spanContent.data?.links ?? [];
  const linkSelection = useSelection(links, linkKey);
  const link = linkSelection.selected;

  const regions = useRegions(links.length > 0 ? ["spans", "links"] : ["spans"]);

  function handleOpenLink(link: SpanLink) {
    if (link.trace_id === traceId) {
      selectSpan(link.span_id);
      regions.focus("spans");
    } else {
      onOpenTrace(link.trace_id, link.span_id);
    }
  }

  const isBrowsing = !search.isEditing;

  return (
    <box flexGrow={1}>
      <PageBody>
        {traceSpans.isError ? (
          <Placeholder text="Failed to load trace" variant="error" />
        ) : !isDefined(root) || !isDefined(deferredSelected) ? (
          <Placeholder text="This trace is no longer available" />
        ) : (
          <>
            <PageHeader>
              <TraceHeader
                traceId={traceId}
                root={root}
                spans={spans}
                matchCount={matches?.size}
                durationMs={durationMs}
              />
            </PageHeader>
            <FocusScope focused={isBrowsing}>
              <Split>
                <Region regions={regions} name="spans">
                  <SpanWaterfall
                    selection={selection}
                    traceDurationMs={durationMs}
                    hiddenCounts={hiddenCounts(spans, folded)}
                    highlighted={highlighted}
                  />
                </Region>
                <SpanDetails
                  key={deferredSelected.span_id}
                  ref={detailsRef}
                  traceId={traceId}
                  span={deferredSelected}
                >
                  <Region regions={regions} name="links">
                    <LinkList traceId={traceId} selection={linkSelection} />
                  </Region>
                </SpanDetails>
              </Split>
            </FocusScope>
          </>
        )}
      </PageBody>
      <KeyHints>
        <SearchInput search={search} placeholder="span name, service, attribute or key=value" />
        <SearchKeys search={search} onApply={() => setIsJumping(true)} />
        <FocusScope focused={isBrowsing}>
          {search.text === "" && (
            <Key name="escape" onPress={() => onBack()}>
              back
            </Key>
          )}
          <Key name="l" onPress={() => onOpenLogs()}>
            logs
          </Key>
          {isDefined(root) && (
            <MarkKeys
              trace={{ traceId, root: { service_name: root.service_name, name: root.name } }}
              marked={marked}
              onMark={mark}
              onUnmark={unmark}
              onCompare={onCompare}
            />
          )}
          {isDefined(selected) && (
            <>
              <Region regions={regions} name="spans">
                <Key
                  name="shift+l"
                  description="logs of the selected span"
                  onPress={() => onOpenLogs(selected.span_id)}
                />
                {isDefined(matches) && matches.size > 0 && (
                  <StepKeys
                    forward="n"
                    backward="shift+n"
                    backwardDescription="previous match"
                    onStep={(step) => selectFirstMatch(around(spans, selected, step))}
                  >
                    next match
                  </StepKeys>
                )}
                <ErrorKeys selection={selection} isError={(span) => span.is_error} />
                {descendantCount(spans, selected) > 0 && (
                  <Key
                    name="space"
                    description={
                      folded.has(selected.span_id)
                        ? "unfold the span's children"
                        : "fold the span's children"
                    }
                    onPress={() => setFolded((prevFolded) => toggle(prevFolded, selected.span_id))}
                  >
                    {folded.has(selected.span_id) ? "unfold" : "fold"}
                  </Key>
                )}
                <Key
                  name="c"
                  description={showCriticalPath ? "show every span" : "highlight the critical path"}
                  onPress={() =>
                    setShowCriticalPath((prevShowCriticalPath) => !prevShowCriticalPath)
                  }
                >
                  {showCriticalPath ? "all spans" : "critical"}
                </Key>
                <CopyKey name="y" text={selected.span_id} description="copy the span's ID">
                  copy id
                </CopyKey>
                <CopyKey name="shift+y" text={traceId} description="copy the trace's ID" />
              </Region>
              <ScrollKeys target={detailsRef} />
            </>
          )}
          <Region regions={regions} name="links">
            <ListKeys
              selection={linkSelection}
              forwardDescription="next link"
              backwardDescription="previous link"
            />
            {isDefined(link) && canOpenLink(link, traceId, spans) && (
              <Key name="return" onPress={() => handleOpenLink(link)}>
                open link
              </Key>
            )}
          </Region>
        </FocusScope>
        <FocusScope focused={isBrowsing}>
          <RegionKeys regions={regions} />
        </FocusScope>
      </KeyHints>
    </box>
  );
}
