import type { ScrollBoxRenderable } from "@opentui/core";
import { useQuery, useSuspenseQueries } from "@tanstack/react-query";
import { useDeferredValue, useRef, useState } from "react";

import { useConnection } from "#query/connection.ts";
import { MarkKeys } from "#traces/mark-keys.tsx";
import {
  criticalPath,
  descendantCount,
  unfoldTo,
  hiddenCounts,
  traceDuration,
  shownSpans,
} from "#traces/span-tree.ts";
import type { Span, SpanLink } from "#traces/span.ts";
import { useTraceMark } from "#traces/trace-mark.tsx";
import { spanContentQuery, spanMatchesQuery, traceSpansQuery } from "#traces/trace-queries.ts";
import { CopyKey } from "#ui/keys/clipboard.tsx";
import { FocusScope } from "#ui/keys/focus.tsx";
import { ErrorKeys, Key, KeyHints, ListKeys, StepKeys } from "#ui/keys/key-hints.tsx";
import { Region, RegionKeys, useRegions } from "#ui/keys/region.tsx";
import { PageBody } from "#ui/page-body.tsx";
import { PageHeader } from "#ui/page-header.tsx";
import { Placeholder } from "#ui/placeholder.tsx";
import { ScrollKeys } from "#ui/scroll-box.tsx";
import { SearchInput } from "#ui/search/search-input.tsx";
import { SearchKeys } from "#ui/search/search-keys.tsx";
import { useSearch } from "#ui/search/use-search.ts";
import { Split } from "#ui/split.tsx";
import { useSelection } from "#ui/table/use-selection.ts";
import { around } from "#utils/cycle.ts";
import { isDefined } from "#utils/is-defined.ts";
import { toggle } from "#utils/set.ts";

import { canOpenLink, LinkList, linkKey } from "./link-list.tsx";
import { SpanDetails } from "./span-details.tsx";
import { SpanWaterfall } from "./span-waterfall.tsx";
import { TraceHeader } from "./trace-header.tsx";

export interface WaterfallState {
  search: string;
  folded: ReadonlySet<string>;
  showCriticalPath: boolean;
}

export const FIRST_WATERFALL_STATE: WaterfallState = {
  search: "",
  folded: new Set(),
  showCriticalPath: false,
};

interface WaterfallPageProps {
  traceId: string;
  spanId: string | null;
  state: WaterfallState;
  onStateChange: (update: (state: WaterfallState) => WaterfallState) => void;
  onBack: () => void;
  onCompare: (before: string, after: string) => void;
  onOpenLogs: (spanId?: string) => void;
  onOpenTrace: (traceId: string, spanId: string) => void;
}

export function WaterfallPage({
  traceId,
  spanId,
  state,
  onStateChange,
  onBack,
  onCompare,
  onOpenLogs,
  onOpenTrace,
}: WaterfallPageProps) {
  const connection = useConnection();
  const { marked, mark } = useTraceMark();
  const search = useSearch(state.search, (search) =>
    onStateChange((state) => ({ ...state, search })),
  );
  const [jumping, setJumping] = useState(false);
  const { folded, showCriticalPath } = state;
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
  const onCriticalPath = showCriticalPath ? criticalPath(spans) : null;
  const highlighted =
    isDefined(onCriticalPath) && isDefined(matches)
      ? onCriticalPath.intersection(matches)
      : (onCriticalPath ?? matches);

  const shown = shownSpans(spans, folded);
  const selection = useSelection(shown, (span) => span.span_id, spanId);
  const { selected } = selection;
  const deferredSelected = useDeferredValue(selected);

  function setFolded(update: (folded: ReadonlySet<string>) => ReadonlySet<string>) {
    onStateChange((state) => ({ ...state, folded: update(state.folded) }));
  }

  function selectSpan(spanId: string) {
    setFolded((folded) => unfoldTo(spans, folded, spanId));
    selection.select(spanId);
  }

  function selectFirstMatch(candidates: Span[]) {
    const match = candidates.find((span) => matches?.has(span.span_id) === true);
    if (isDefined(match)) {
      selectSpan(match.span_id);
    }
  }

  if (jumping && search.deferredText === search.text && isDefined(selected)) {
    setJumping(false);
    selectFirstMatch([selected, ...around(spans, selected, 1)]);
  }

  const selectedSpanId = deferredSelected?.span_id;
  const spanContentOptions = spanContentQuery(connection, traceId, selectedSpanId);
  const spanContent = useQuery({ ...spanContentOptions, enabled: isDefined(selectedSpanId) });
  const links = spanContent.data?.links ?? [];
  const linkSelection = useSelection(links, linkKey);
  const link = linkSelection.selected;

  const regions = useRegions(links.length > 0 ? ["spans", "links"] : ["spans"]);

  function openLink(link: SpanLink) {
    if (link.trace_id === traceId) {
      selectSpan(link.span_id);
      regions.focus("spans");
    } else {
      onOpenTrace(link.trace_id, link.span_id);
    }
  }

  const browsing = !search.isEditing;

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
            <FocusScope focused={browsing}>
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
        <SearchKeys search={search} onApply={() => setJumping(true)} />
        <FocusScope focused={browsing}>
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
                    onPress={() => setFolded((folded) => toggle(folded, selected.span_id))}
                  >
                    {folded.has(selected.span_id) ? "unfold" : "fold"}
                  </Key>
                )}
                <Key
                  name="c"
                  description={showCriticalPath ? "show every span" : "highlight the critical path"}
                  onPress={() =>
                    onStateChange((state) => ({
                      ...state,
                      showCriticalPath: !state.showCriticalPath,
                    }))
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
              <Key name="return" onPress={() => openLink(link)}>
                open link
              </Key>
            )}
          </Region>
        </FocusScope>
        <FocusScope focused={browsing}>
          <RegionKeys regions={regions} />
        </FocusScope>
      </KeyHints>
    </box>
  );
}
