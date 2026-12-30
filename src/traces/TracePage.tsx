import type { ScrollBoxRenderable } from "@opentui/core";
import { useQuery, useSuspenseQueries } from "@tanstack/react-query";
import { useDeferredValue, useRef, useState } from "react";

import { useConnection } from "#query/ConnectionContext.ts";
import { BackKey } from "#ui/keys/BackKey.tsx";
import { CopyKey } from "#ui/keys/Clipboard.tsx";
import { Key, KeyHints } from "#ui/keys/KeyHints.tsx";
import { Region, RegionsContext, useRegions } from "#ui/keys/Region.tsx";
import { PaddedBox } from "#ui/PaddedBox.tsx";
import { PageBody } from "#ui/PageBody.tsx";
import { Placeholder } from "#ui/Placeholder.tsx";
import { ScrollKeys } from "#ui/ScrollBox.tsx";
import { Search } from "#ui/search/Search.tsx";
import { useSearchField } from "#ui/search/useSearchField.ts";
import { SplitPane } from "#ui/SplitPane.tsx";
import { useTable } from "#ui/table/useTable.ts";
import { isDefined } from "#utils/isDefined.ts";
import { type Direction, findNext } from "#utils/list.ts";

import { canOpenLink, LinkList, getLinkKey } from "./LinkList.tsx";
import { MarkKeys } from "./MarkKeys.tsx";
import type { Span, SpanLink } from "./span.ts";
import { SpanDetails } from "./SpanDetails.tsx";
import {
  getCriticalSpanIds,
  getNestedCount,
  unfoldParents,
  getHiddenCounts,
  getTraceDuration,
  getVisibleSpans,
} from "./spanTree.ts";
import { SpanWaterfall } from "./SpanWaterfall.tsx";
import { TraceHeader } from "./TraceHeader.tsx";
import { useTraceMark } from "./TraceMarkContext.tsx";
import { spanContentOptions, spanMatchesOptions, spansOptions } from "./traceQueries.ts";

interface TracePageProps {
  traceId: string;
  spanId?: string;
  onOpenTrace: (target: { traceId: string; spanId?: string }) => void;
  onOpenCompare: (traces: { before: string; after: string }) => void;
  onOpenLogs: (target: { traceId: string; spanId?: string }) => void;
}

export function TracePage({
  traceId,
  spanId,
  onOpenTrace,
  onOpenCompare,
  onOpenLogs,
}: TracePageProps) {
  const connection = useConnection();
  const { marked, mark, unmark } = useTraceMark();
  const search = useSearchField();
  const [isJumping, setIsJumping] = useState(false);
  const [foldedSpanIds, setFoldedSpanIds] = useState<ReadonlySet<string>>(new Set());
  const [showCriticalPath, setShowCriticalPath] = useState(false);
  const detailsRef = useRef<ScrollBoxRenderable>(null);

  const [traceSpans, spanMatches] = useSuspenseQueries({
    queries: [
      spansOptions(connection, traceId),
      spanMatchesOptions(connection, traceId, search.deferredText),
    ],
  });
  const { data: spans } = traceSpans;
  const { data: matchedSpanIds } = spanMatches;
  const [root] = spans;
  const durationMs = getTraceDuration(spans);
  const criticalSpanIds = showCriticalPath ? getCriticalSpanIds(spans) : undefined;
  const highlightedSpanIds =
    isDefined(criticalSpanIds) && isDefined(matchedSpanIds)
      ? criticalSpanIds.intersection(matchedSpanIds)
      : (criticalSpanIds ?? matchedSpanIds);

  const visibleSpans = getVisibleSpans(spans, foldedSpanIds);
  const table = useTable({
    rows: visibleSpans,
    getId(span) {
      return span.span_id;
    },
    initialSelectedId: spanId,
  });
  const selected = table.selected;
  const deferredSelected = useDeferredValue(selected);

  function selectSpan(spanId: string) {
    setFoldedSpanIds((fsi) => unfoldParents(spans, fsi, spanId));
    table.select(spanId);
  }

  function isMatch(span: Span) {
    return matchedSpanIds?.has(span.span_id) === true;
  }

  function selectMatch(from: Span, direction: Direction) {
    const match = findNext(spans, spans.indexOf(from), direction, (span) => isMatch(span));
    if (isDefined(match)) {
      selectSpan(match.span_id);
    }
  }

  if (isJumping && search.deferredText === search.text && isDefined(selected)) {
    setIsJumping(false);
    if (isMatch(selected)) {
      selectSpan(selected.span_id);
    } else {
      selectMatch(selected, 1);
    }
  }

  const selectedSpanId = deferredSelected?.span_id;
  const spanContent = useQuery({
    ...spanContentOptions(connection, { traceId, spanId: selectedSpanId ?? "" }),
    enabled: isDefined(selectedSpanId),
  });
  const links = spanContent.data?.links ?? [];
  const linkTable = useTable({
    rows: links,
    getId(link) {
      return getLinkKey(link);
    },
  });
  const link = linkTable.selected;

  const regions = useRegions(links.length > 0 ? ["spans", "links"] : ["spans"]);

  function openLink(link: SpanLink) {
    if (link.trace_id === traceId) {
      selectSpan(link.span_id);
      regions.focus("spans");
    } else {
      onOpenTrace({ traceId: link.trace_id, spanId: link.span_id });
    }
  }

  return (
    <RegionsContext value={regions}>
      <box flexGrow={1}>
        <PageBody>
          {traceSpans.isError || spanMatches.isError ? (
            <Placeholder text="Failed to load trace" variant="error" />
          ) : !isDefined(root) || !isDefined(deferredSelected) ? (
            <Placeholder text="This trace is no longer stored" />
          ) : (
            <>
              <PaddedBox>
                <TraceHeader
                  traceId={traceId}
                  root={root}
                  spans={spans}
                  matchCount={matchedSpanIds?.size}
                  durationMs={durationMs}
                />
              </PaddedBox>
              <SplitPane>
                <Region name="spans">
                  <SpanWaterfall
                    table={table}
                    traceDurationMs={durationMs}
                    hiddenCounts={getHiddenCounts(spans, foldedSpanIds)}
                    highlightedSpanIds={highlightedSpanIds}
                  />
                </Region>
                <SpanDetails
                  key={deferredSelected.span_id}
                  ref={detailsRef}
                  traceId={traceId}
                  span={deferredSelected}
                >
                  <Region name="links">
                    <LinkList traceId={traceId} table={linkTable} />
                  </Region>
                </SpanDetails>
              </SplitPane>
            </>
          )}
        </PageBody>
        <KeyHints>
          <Search
            search={search}
            placeholder="span name, service, attribute, or key=value"
            onApply={() => setIsJumping(true)}
          />
          {search.text === "" && <BackKey />}
          <Key name="l" onPress={() => onOpenLogs({ traceId })}>
            logs
          </Key>
          {isDefined(root) && (
            <MarkKeys
              trace={{ traceId, root: { service_name: root.service_name, name: root.name } }}
              marked={marked}
              onMark={(trace) => mark(trace)}
              onUnmark={() => unmark()}
              onOpenCompare={onOpenCompare}
            />
          )}
          {isDefined(selected) && (
            <>
              {regions.active === "spans" && (
                <>
                  <Key
                    name="shift+l"
                    description="logs of the selected span"
                    onPress={() => onOpenLogs({ traceId, spanId: selected.span_id })}
                  />
                  {isDefined(matchedSpanIds) && matchedSpanIds.size > 0 && (
                    <>
                      <Key name="n" onPress={() => selectMatch(selected, 1)}>
                        next match
                      </Key>
                      <Key
                        name="shift+n"
                        description="previous match"
                        onPress={() => selectMatch(selected, -1)}
                      />
                    </>
                  )}
                  {table.rows.some((span) => span.is_error) && (
                    <>
                      <Key name="e" onPress={() => table.moveToMatch(1, (span) => span.is_error)}>
                        next error
                      </Key>
                      <Key
                        name="shift+e"
                        description="previous error"
                        onPress={() => table.moveToMatch(-1, (span) => span.is_error)}
                      />
                    </>
                  )}
                  {getNestedCount(spans, selected) > 0 && (
                    <Key
                      name="space"
                      description={
                        foldedSpanIds.has(selected.span_id)
                          ? "unfold the span's children"
                          : "fold the span's children"
                      }
                      onPress={() =>
                        setFoldedSpanIds((fsi) =>
                          fsi.symmetricDifference(new Set([selected.span_id])),
                        )
                      }
                    >
                      {foldedSpanIds.has(selected.span_id) ? "unfold" : "fold"}
                    </Key>
                  )}
                  <Key
                    name="c"
                    description={
                      showCriticalPath ? "show every span" : "highlight the critical path"
                    }
                    onPress={() => setShowCriticalPath((scp) => !scp)}
                  >
                    {showCriticalPath ? "all spans" : "critical"}
                  </Key>
                  <CopyKey name="y" text={selected.span_id} description="copy the span's ID">
                    copy id
                  </CopyKey>
                  <CopyKey name="shift+y" text={traceId} description="copy the trace's ID" />
                </>
              )}
              <ScrollKeys scrollRef={detailsRef} />
            </>
          )}
          {regions.active === "links" && (
            <>
              <Key
                name="down"
                alias="j"
                description="next link"
                onPress={() => linkTable.move(1)}
              />
              <Key
                name="up"
                alias="k"
                description="previous link"
                onPress={() => linkTable.move(-1)}
              />
              {isDefined(link) && canOpenLink(link, traceId, spans) && (
                <Key name="return" onPress={() => openLink(link)}>
                  open link
                </Key>
              )}
            </>
          )}
        </KeyHints>
      </box>
    </RegionsContext>
  );
}
