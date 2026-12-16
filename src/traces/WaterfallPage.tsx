import type { ScrollBoxRenderable } from "@opentui/core";
import { useQuery, useSuspenseQueries } from "@tanstack/react-query";
import { useDeferredValue, useRef, useState } from "react";

import { useConnection } from "#query/ConnectionContext.ts";
import { BackKey } from "#ui/keys/BackKey.tsx";
import { CopyKey } from "#ui/keys/Clipboard.tsx";
import { ErrorKeys, Key, KeyHints, ListKeys, StepKeys } from "#ui/keys/KeyHints.tsx";
import { Region, RegionKeys, useRegions } from "#ui/keys/Region.tsx";
import { PageBody } from "#ui/PageBody.tsx";
import { PageHeader } from "#ui/PageHeader.tsx";
import { Placeholder } from "#ui/Placeholder.tsx";
import { useNavigate, useParams, useSearch } from "#ui/router.tsx";
import { ScrollKeys } from "#ui/ScrollBox.tsx";
import { SearchInput } from "#ui/search/SearchInput.tsx";
import { SearchKeys } from "#ui/search/SearchKeys.tsx";
import { useSearchField } from "#ui/search/useSearchField.ts";
import { Split } from "#ui/Split.tsx";
import { useTable } from "#ui/table/useTable.ts";
import { around, toggle } from "#utils/collection.ts";
import { isDefined } from "#utils/isDefined.ts";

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
import { spanContentQuery, spanMatchesQuery, spansQuery } from "./traceQueries.ts";

export function WaterfallPage() {
  const { traceId } = useParams({ from: "/traces/$traceId" });
  const { spanId } = useSearch({ from: "/traces/$traceId" });
  const navigate = useNavigate();
  const connection = useConnection();
  const { marked, mark, unmark } = useTraceMark();
  const search = useSearchField();
  const [isJumping, setIsJumping] = useState(false);
  const [foldedSpanIds, setFoldedSpanIds] = useState<ReadonlySet<string>>(new Set());
  const [showCriticalPath, setShowCriticalPath] = useState(false);
  const detailsRef = useRef<ScrollBoxRenderable>(null);

  const [traceSpans, spanMatches] = useSuspenseQueries({
    queries: [
      spansQuery(connection, traceId),
      spanMatchesQuery(connection, traceId, search.deferredText),
    ],
  });
  const { data: spans } = traceSpans;
  const { data: matchedSpanIds } = spanMatches;
  const [root] = spans;
  const durationMs = traceDuration(spans);
  const criticalPathSpanIds = showCriticalPath ? criticalPath(spans) : undefined;
  const highlightedSpanIds =
    isDefined(criticalPathSpanIds) && isDefined(matchedSpanIds)
      ? criticalPathSpanIds.intersection(matchedSpanIds)
      : (criticalPathSpanIds ?? matchedSpanIds);

  const shown = shownSpans(spans, foldedSpanIds);
  const table = useTable({
    data: shown,
    getRowId: (span) => span.span_id,
    initialSelectedId: spanId,
  });
  const selected = table.selected;
  const deferredSelected = useDeferredValue(selected);

  function selectSpan(spanId: string) {
    setFoldedSpanIds((old) => unfoldTo(spans, old, spanId));
    table.selectRow(spanId);
  }

  function selectFirstMatch(candidates: Span[]) {
    const match = candidates.find((span) => matchedSpanIds?.has(span.span_id) === true);
    if (isDefined(match)) {
      selectSpan(match.span_id);
    }
  }

  if (isJumping && search.deferredText === search.text && isDefined(selected)) {
    setIsJumping(false);
    selectFirstMatch([selected, ...around(spans, selected, 1)]);
  }

  const selectedSpanId = deferredSelected?.span_id;
  const spanContentOptions = spanContentQuery(connection, {
    traceId,
    spanId: selectedSpanId ?? "",
  });
  const spanContent = useQuery({ ...spanContentOptions, enabled: isDefined(selectedSpanId) });
  const links = spanContent.data?.links ?? [];
  const linkTable = useTable({ data: links, getRowId: linkKey });
  const link = linkTable.selected;

  const regions = useRegions(links.length > 0 ? ["spans", "links"] : ["spans"]);

  function openLink(link: SpanLink) {
    if (link.trace_id === traceId) {
      selectSpan(link.span_id);
      regions.focus("spans");
    } else {
      navigate({
        to: "/traces/$traceId",
        params: { traceId: link.trace_id },
        search: { spanId: link.span_id },
      });
    }
  }

  return (
    <box flexGrow={1}>
      <PageBody>
        {traceSpans.isError || spanMatches.isError ? (
          <Placeholder text="Failed to load trace" variant="error" />
        ) : !isDefined(root) || !isDefined(deferredSelected) ? (
          <Placeholder text="This trace is no longer stored" />
        ) : (
          <>
            <PageHeader>
              <TraceHeader
                traceId={traceId}
                root={root}
                spans={spans}
                matchCount={matchedSpanIds?.size}
                durationMs={durationMs}
              />
            </PageHeader>
            <Split>
              <Region regions={regions} name="spans">
                <SpanWaterfall
                  table={table}
                  traceDurationMs={durationMs}
                  hiddenCounts={hiddenCounts(spans, foldedSpanIds)}
                  highlightedSpanIds={highlightedSpanIds}
                />
              </Region>
              <SpanDetails
                key={deferredSelected.span_id}
                ref={detailsRef}
                traceId={traceId}
                span={deferredSelected}
              >
                <Region regions={regions} name="links">
                  <LinkList traceId={traceId} table={linkTable} />
                </Region>
              </SpanDetails>
            </Split>
          </>
        )}
      </PageBody>
      <KeyHints>
        <SearchInput search={search} placeholder="span name, service, attribute, or key=value" />
        <SearchKeys search={search} onApply={() => setIsJumping(true)} />
        {search.text === "" && <BackKey />}
        <Key name="l" onPress={() => navigate({ to: "/logs", search: { traceId } })}>
          logs
        </Key>
        {isDefined(root) && (
          <MarkKeys
            trace={{ traceId, root: { service_name: root.service_name, name: root.name } }}
            marked={marked}
            onMark={mark}
            onUnmark={unmark}
          />
        )}
        {isDefined(selected) && (
          <>
            <Region regions={regions} name="spans">
              <Key
                name="shift+l"
                description="logs of the selected span"
                onPress={() =>
                  navigate({ to: "/logs", search: { traceId, spanId: selected.span_id } })
                }
              />
              {isDefined(matchedSpanIds) && matchedSpanIds.size > 0 && (
                <StepKeys
                  forward="n"
                  backward="shift+n"
                  backwardDescription="previous match"
                  onStep={(step) => selectFirstMatch(around(spans, selected, step))}
                >
                  next match
                </StepKeys>
              )}
              <ErrorKeys table={table} isError={(span) => span.is_error} />
              {descendantCount(spans, selected) > 0 && (
                <Key
                  name="space"
                  description={
                    foldedSpanIds.has(selected.span_id)
                      ? "unfold the span's children"
                      : "fold the span's children"
                  }
                  onPress={() => setFoldedSpanIds((old) => toggle(old, selected.span_id))}
                >
                  {foldedSpanIds.has(selected.span_id) ? "unfold" : "fold"}
                </Key>
              )}
              <Key
                name="c"
                description={showCriticalPath ? "show every span" : "highlight the critical path"}
                onPress={() => setShowCriticalPath((old) => !old)}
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
            table={linkTable}
            forwardDescription="next link"
            backwardDescription="previous link"
          />
          {isDefined(link) && canOpenLink(link, traceId, spans) && (
            <Key name="return" onPress={() => openLink(link)}>
              open link
            </Key>
          )}
        </Region>
        <RegionKeys regions={regions} />
      </KeyHints>
    </box>
  );
}
