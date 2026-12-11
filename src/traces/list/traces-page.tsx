import { usePrefetchQuery, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useDeferredValue } from "react";

import { useConnection } from "#query/connection.ts";
import type { TimeRange } from "#telemetry/time-buckets.ts";
import { MarkKeys } from "#traces/mark-keys.tsx";
import type { TraceFilter, TraceQuery } from "#traces/read-traces.ts";
import { traceDuration } from "#traces/span-tree.ts";
import { useTraceMark } from "#traces/trace-mark.tsx";
import { traceListQuery, traceSpansQuery, traceTimelineQuery } from "#traces/trace-queries.ts";
import { TRACE_SORT_COLUMNS, type Trace, type TraceSort } from "#traces/trace.ts";
import { useAvailableSize } from "#ui/available-size.tsx";
import { Meta } from "#ui/details.tsx";
import { HistogramBoundary } from "#ui/histogram/histogram-boundary.tsx";
import { RangeKeys } from "#ui/histogram/range-keys.tsx";
import { timeRangeLabel } from "#ui/histogram/time-columns.ts";
import { fitsHistogram, TimeHistogram } from "#ui/histogram/time-histogram.tsx";
import { useTimeRange } from "#ui/histogram/use-time-range.ts";
import { CopyKey } from "#ui/keys/clipboard.tsx";
import { FocusScope } from "#ui/keys/focus.tsx";
import { ErrorKeys, Key, KeyHints, SortKeys } from "#ui/keys/key-hints.tsx";
import { PageBody } from "#ui/page-body.tsx";
import { Chip, Count, PageHeader } from "#ui/page-header.tsx";
import { Placeholder } from "#ui/placeholder.tsx";
import { SearchInput } from "#ui/search/search-input.tsx";
import { SearchKeys } from "#ui/search/search-keys.tsx";
import { useSearch } from "#ui/search/use-search.ts";
import { useSelection } from "#ui/table/use-selection.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/is-defined.ts";
import { formatShownCount } from "#utils/number.ts";
import { formatDuration } from "#utils/time.ts";

import { TraceTable } from "./trace-table.tsx";

const MIN_TABLE_HEIGHT = 6;

function hasErrors(trace: Trace) {
  return trace.error_count > 0;
}

interface TracesHistogramProps {
  filter: TraceFilter;
  selected?: TimeRange;
}

function TracesHistogram({ filter, selected }: TracesHistogramProps) {
  const connection = useConnection();
  const { data: timeline } = useSuspenseQuery({
    ...traceTimelineQuery(connection, filter),
    refetchOnMount: false,
  });

  return (
    <TimeHistogram
      title="Traces over time"
      occupied={timeline.occupied}
      newestBucketMs={timeline.newestBucketMs}
      selected={selected}
    />
  );
}

export interface TracesState {
  search: string;
  errorsOnly: boolean;
  timeRange?: TimeRange;
  sort: TraceSort;
}

export const FIRST_TRACES_STATE: TracesState = {
  search: "",
  errorsOnly: false,
  sort: { column: "start_time", descending: true },
};

interface TracesPageProps {
  state: TracesState;
  onStateChange: (update: (state: TracesState) => TracesState) => void;
  onOpen: (traceId: string, spanId: string | null) => void;
  onCompare: (before: string, after: string) => void;
  onBack?: () => void;
}

export function TracesPage({ state, onStateChange, onOpen, onCompare, onBack }: TracesPageProps) {
  const connection = useConnection();
  const { marked, mark } = useTraceMark();
  const { height = 0 } = useAvailableSize();
  const search = useSearch(state.search, (search) =>
    onStateChange((state) => ({ ...state, search })),
  );
  const deferredErrorsOnly = useDeferredValue(state.errorsOnly);
  const timeRange = useTimeRange(state.timeRange, (update) =>
    onStateChange((state) => ({ ...state, timeRange: update(state.timeRange) })),
  );
  const deferredSort = useDeferredValue(state.sort);

  const filter: TraceFilter = { search: search.deferredText, errorsOnly: deferredErrorsOnly };
  const query: TraceQuery = {
    ...filter,
    timeRange: timeRange.deferredSelected,
    sort: deferredSort,
  };
  usePrefetchQuery(traceTimelineQuery(connection, filter));
  const traceList = useSuspenseQuery(traceListQuery(connection, query));
  const timeline = useQuery(traceTimelineQuery(connection, filter)).data;

  const { traces, totalCount } = traceList.data;

  const selection = useSelection(traces, (trace) => trace.trace_id);
  const { selected } = selection;
  const markedTraceId = marked?.traceId;
  const markedSpansOptions = traceSpansQuery(connection, markedTraceId);
  const { data: markedSpans = [] } = useQuery({
    ...markedSpansOptions,
    enabled: isDefined(markedTraceId),
  });
  const markedStored = markedSpans.length > 0;

  const filtered =
    search.deferredText !== "" || deferredErrorsOnly || isDefined(timeRange.deferredSelected);
  const browsing = !search.isEditing;

  return (
    <box flexGrow={1}>
      <PageBody>
        <PageHeader>
          <Meta>
            {state.errorsOnly && <Chip color={THEME.textError}>errors only</Chip>}
            {isDefined(timeRange.selected) && <Chip>{timeRangeLabel(timeRange.selected)}</Chip>}
            {isDefined(marked) && (
              <Chip>
                vs {marked.root.name}
                {markedStored && ` ${formatDuration(traceDuration(markedSpans))}`}
              </Chip>
            )}
            <Count>{formatShownCount(traces.length, totalCount, "trace")}</Count>
          </Meta>
        </PageHeader>
        {fitsHistogram(height, MIN_TABLE_HEIGHT) && (
          <FocusScope focused={browsing}>
            <HistogramBoundary>
              <TracesHistogram filter={filter} selected={timeRange.selected} />
            </HistogramBoundary>
          </FocusScope>
        )}
        {traceList.isError ? (
          <Placeholder text="Failed to load traces" variant="error" />
        ) : !isDefined(selected) ? (
          <Placeholder text={filtered ? "No traces match" : "Waiting for traces..."} />
        ) : (
          <FocusScope focused={browsing}>
            <TraceTable selection={selection} sort={deferredSort} />
          </FocusScope>
        )}
      </PageBody>
      <KeyHints>
        <SearchInput search={search} placeholder="trace name, service, ID or key=value" />
        <SearchKeys search={search} />
        <FocusScope focused={browsing}>
          {isDefined(selected) && (
            <>
              <Key
                name="return"
                onPress={() => onOpen(selected.trace_id, selected.operation_span_id)}
              >
                open
              </Key>
              <MarkKeys
                trace={{
                  traceId: selected.trace_id,
                  root: { service_name: selected.service_name, name: selected.name },
                }}
                marked={markedStored ? marked : undefined}
                onMark={mark}
                onCompare={onCompare}
              />
              <CopyKey name="y" text={selected.trace_id}>
                copy id
              </CopyKey>
            </>
          )}
          <ErrorKeys selection={selection} isError={(trace) => hasErrors(trace)} />
        </FocusScope>
        <FocusScope focused={browsing}>
          {search.text === "" &&
            (isDefined(timeRange.selected) ? (
              <Key name="escape" onPress={() => timeRange.clear()}>
                any time
              </Key>
            ) : (
              isDefined(onBack) && (
                <Key name="escape" onPress={() => onBack()}>
                  back
                </Key>
              )
            ))}
          {isDefined(timeline) && timeline.occupied.length > 0 && (
            <RangeKeys timeRange={timeRange} occupied={timeline.occupied} />
          )}
          <Key
            name="s"
            onPress={() => onStateChange((state) => ({ ...state, errorsOnly: !state.errorsOnly }))}
          >
            status
          </Key>
          <SortKeys
            columns={TRACE_SORT_COLUMNS}
            onChange={(update) =>
              onStateChange((state) => ({ ...state, sort: update(state.sort) }))
            }
          />
        </FocusScope>
      </KeyHints>
    </box>
  );
}
