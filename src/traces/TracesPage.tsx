import { usePrefetchQuery, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";

import { useConnection } from "#query/ConnectionContext.ts";
import type { TimeRange } from "#telemetry/timeBuckets.ts";
import { useAvailableSize } from "#ui/AvailableSizeContext.tsx";
import { Meta } from "#ui/Details.tsx";
import { HistogramBoundary } from "#ui/histogram/HistogramBoundary.tsx";
import { RangeKeys } from "#ui/histogram/RangeKeys.tsx";
import { timeRangeLabel } from "#ui/histogram/timeColumns.ts";
import { fitsHistogram, TimeHistogram } from "#ui/histogram/TimeHistogram.tsx";
import { useTimeRange } from "#ui/histogram/useTimeRange.ts";
import { CopyKey } from "#ui/keys/Clipboard.tsx";
import { FocusScope } from "#ui/keys/Focus.tsx";
import { ErrorKeys, Key, KeyHints, SortKeys } from "#ui/keys/KeyHints.tsx";
import { PageBody } from "#ui/PageBody.tsx";
import { Chip, Count, PageHeader } from "#ui/PageHeader.tsx";
import { Placeholder } from "#ui/Placeholder.tsx";
import { SearchInput } from "#ui/search/SearchInput.tsx";
import { SearchKeys } from "#ui/search/SearchKeys.tsx";
import { useSearchField } from "#ui/search/useSearchField.ts";
import { useSelection } from "#ui/table/useSelection.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { formatShownCount } from "#utils/number.ts";
import { formatDuration } from "#utils/time.ts";

import { MarkKeys } from "./MarkKeys.tsx";
import type { TraceFilter, TraceQuery } from "./readTraces.ts";
import { traceDuration } from "./spanTree.ts";
import { TRACE_SORT_COLUMNS, type Trace, type TraceSort } from "./trace.ts";
import { useTraceMark } from "./TraceMarkContext.tsx";
import { traceListQuery, traceSpansQuery, traceTimelineQuery } from "./traceQueries.ts";
import { TraceTable } from "./TraceTable.tsx";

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

interface TracesPageProps {
  onOpen: (traceId: string, spanId: string | null) => void;
  onCompare: (before: string, after: string) => void;
  onBack?: () => void;
}

export function TracesPage({ onOpen, onCompare, onBack }: TracesPageProps) {
  const connection = useConnection();
  const { marked, mark, unmark } = useTraceMark();
  const { height = 0 } = useAvailableSize();
  const search = useSearchField();
  const [showErrorsOnly, setShowErrorsOnly] = useState(false);
  const deferredShowErrorsOnly = useDeferredValue(showErrorsOnly);
  const timeRange = useTimeRange();
  const [sort, setSort] = useState<TraceSort>({ column: "start_time", descending: true });
  const deferredSort = useDeferredValue(sort);

  const filter: TraceFilter = { search: search.deferredText, errorsOnly: deferredShowErrorsOnly };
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
  const isMarkedStored = markedSpans.length > 0;

  const isFiltered =
    search.deferredText !== "" || deferredShowErrorsOnly || isDefined(timeRange.deferredSelected);
  const isBrowsing = !search.isEditing;

  return (
    <box flexGrow={1}>
      <PageBody>
        <PageHeader>
          <Meta>
            {showErrorsOnly && <Chip color={THEME.textError}>errors only</Chip>}
            {isDefined(timeRange.selected) && <Chip>{timeRangeLabel(timeRange.selected)}</Chip>}
            {isDefined(marked) && (
              <Chip>
                vs {marked.root.name}
                {isMarkedStored && ` ${formatDuration(traceDuration(markedSpans))}`}
              </Chip>
            )}
            <Count>{formatShownCount(traces.length, totalCount, "trace")}</Count>
          </Meta>
        </PageHeader>
        {fitsHistogram(height, MIN_TABLE_HEIGHT) && (
          <FocusScope focused={isBrowsing}>
            <HistogramBoundary>
              <TracesHistogram filter={filter} selected={timeRange.selected} />
            </HistogramBoundary>
          </FocusScope>
        )}
        {traceList.isError ? (
          <Placeholder text="Failed to load traces" variant="error" />
        ) : !isDefined(selected) ? (
          <Placeholder text={isFiltered ? "No traces match" : "Waiting for traces..."} />
        ) : (
          <FocusScope focused={isBrowsing}>
            <TraceTable selection={selection} sort={deferredSort} />
          </FocusScope>
        )}
      </PageBody>
      <KeyHints>
        <SearchInput search={search} placeholder="trace name, service, ID or key=value" />
        <SearchKeys search={search} />
        <FocusScope focused={isBrowsing}>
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
                marked={isMarkedStored ? marked : undefined}
                onMark={mark}
                onUnmark={unmark}
                onCompare={onCompare}
              />
              <CopyKey name="y" text={selected.trace_id}>
                copy id
              </CopyKey>
            </>
          )}
          <ErrorKeys selection={selection} isError={(trace) => hasErrors(trace)} />
        </FocusScope>
        <FocusScope focused={isBrowsing}>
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
            onPress={() => setShowErrorsOnly((prevShowErrorsOnly) => !prevShowErrorsOnly)}
          >
            status
          </Key>
          <SortKeys columns={TRACE_SORT_COLUMNS} onChange={(action) => setSort(action)} />
        </FocusScope>
      </KeyHints>
    </box>
  );
}
