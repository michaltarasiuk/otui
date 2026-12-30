import { usePrefetchQuery, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";

import { useConnection } from "#query/ConnectionContext.ts";
import { useQueryData } from "#query/useQueryData.ts";
import type { TimeRange } from "#telemetry/timeBuckets.ts";
import { useAvailableSize } from "#ui/AvailableSizeContext.tsx";
import { FilterBar, Badge, ResultCount } from "#ui/FilterBar.tsx";
import { HistogramErrorBoundary } from "#ui/histogram/HistogramErrorBoundary.tsx";
import { formatTimeRange } from "#ui/histogram/timeColumns.ts";
import { canFitHistogram, TimeHistogram } from "#ui/histogram/TimeHistogram.tsx";
import { useTimeRange } from "#ui/histogram/useTimeRange.ts";
import { BackKey } from "#ui/keys/BackKey.tsx";
import { CopyKey } from "#ui/keys/Clipboard.tsx";
import { Key, KeyHints } from "#ui/keys/KeyHints.tsx";
import { PaddedBox } from "#ui/PaddedBox.tsx";
import { PageBody } from "#ui/PageBody.tsx";
import { Placeholder } from "#ui/Placeholder.tsx";
import { Search } from "#ui/search/Search.tsx";
import { useSearchField } from "#ui/search/useSearchField.ts";
import { getNextSort } from "#ui/table/sort.ts";
import { useTable } from "#ui/table/useTable.ts";
import { THEME } from "#ui/theme.ts";
import { formatFilteredCount, formatDuration } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";
import { toOneLine } from "#utils/text.ts";

import { MarkKeys } from "./MarkKeys.tsx";
import { TRACE_SORT_COLUMNS, type Trace, type TraceSort } from "./trace.ts";
import type { TraceFilters, TraceListView } from "./traceData.ts";
import { useTraceMark } from "./TraceMarkContext.tsx";
import { traceListOptions, traceDurationOptions, traceHistogramOptions } from "./traceQueries.ts";
import { TraceTable } from "./TraceTable.tsx";

function hasErrors(trace: Trace) {
  return trace.error_count > 0;
}

interface TracesPageProps {
  onOpenTrace: (target: { traceId: string; spanId?: string }) => void;
  onOpenCompare: (traces: { before: string; after: string }) => void;
}

export function TracesPage({ onOpenTrace, onOpenCompare }: TracesPageProps) {
  const connection = useConnection();
  const { marked, mark, unmark } = useTraceMark();
  const { height = 0 } = useAvailableSize();
  const search = useSearchField();
  const [errorsOnly, setErrorsOnly] = useState(false);
  const deferredErrorsOnly = useDeferredValue(errorsOnly);
  const timeRange = useTimeRange();
  const [sort, setSort] = useState<TraceSort>({ column: "start_time", descending: true });
  const deferredSort = useDeferredValue(sort);

  const filters: TraceFilters = { search: search.deferredText, errorsOnly: deferredErrorsOnly };
  const view: TraceListView = {
    filters,
    timeRange: timeRange.deferredSelected,
    sort: deferredSort,
  };
  usePrefetchQuery(traceHistogramOptions(connection, filters));
  const traceList = useSuspenseQuery(traceListOptions(connection, view));
  const histogram = useQuery(traceHistogramOptions(connection, filters)).data;

  const { traces, totalCount } = traceList.data;

  const table = useTable({
    rows: traces,
    getId(trace) {
      return trace.trace_id;
    },
  });
  const selected = table.selected;
  const markedTraceId = marked?.traceId;
  const markedDuration = useQuery({
    ...traceDurationOptions(connection, markedTraceId ?? ""),
    enabled: isDefined(markedTraceId),
  });
  const isMarkedStored = isDefined(markedDuration.data);

  const isFiltered =
    search.deferredText !== "" || deferredErrorsOnly || isDefined(timeRange.deferredSelected);

  return (
    <box flexGrow={1}>
      <PageBody>
        <FilterBar>
          {errorsOnly && <Badge color={THEME.textError}>errors only</Badge>}
          {isDefined(timeRange.selected) && <Badge>{formatTimeRange(timeRange.selected)}</Badge>}
          {isDefined(marked) && (
            <Badge>
              vs {toOneLine(marked.root.name)}
              {markedDuration.isError
                ? " (failed to load)"
                : isDefined(markedDuration.data) && ` ${formatDuration(markedDuration.data)}`}
            </Badge>
          )}
          <ResultCount>{formatFilteredCount(traces.length, totalCount, "trace")}</ResultCount>
        </FilterBar>
        {canFitHistogram(height, 6) && (
          <HistogramErrorBoundary>
            <TracesHistogram filters={filters} selected={timeRange.selected} />
          </HistogramErrorBoundary>
        )}
        {traceList.isError ? (
          <Placeholder text="Failed to load traces" variant="error" />
        ) : !isDefined(selected) ? (
          <Placeholder text={isFiltered ? "No traces match" : "Waiting for traces..."} />
        ) : (
          <TraceTable table={table} sort={deferredSort} />
        )}
      </PageBody>
      <KeyHints>
        <Search search={search} placeholder="trace name, service, ID, or key=value" />
        {isDefined(selected) && (
          <>
            <Key
              name="return"
              onPress={() =>
                onOpenTrace({
                  traceId: selected.trace_id,
                  spanId: selected.operation_span_id ?? undefined,
                })
              }
            >
              open
            </Key>
            <MarkKeys
              trace={{
                traceId: selected.trace_id,
                root: { service_name: selected.service_name, name: selected.name },
              }}
              marked={isMarkedStored ? marked : undefined}
              onMark={(trace) => mark(trace)}
              onUnmark={() => unmark()}
              onOpenCompare={onOpenCompare}
            />
            <CopyKey name="y" text={selected.trace_id}>
              copy id
            </CopyKey>
          </>
        )}
        {table.rows.some((trace) => hasErrors(trace)) && (
          <>
            <Key name="e" onPress={() => table.moveToMatch(1, (trace) => hasErrors(trace))}>
              next error
            </Key>
            <Key
              name="shift+e"
              description="previous error"
              onPress={() => table.moveToMatch(-1, (trace) => hasErrors(trace))}
            />
          </>
        )}
        {search.text === "" &&
          (isDefined(timeRange.selected) ? (
            <Key name="escape" onPress={() => timeRange.clear()}>
              any time
            </Key>
          ) : (
            <BackKey />
          ))}
        {isDefined(histogram) && histogram.buckets.length > 0 && (
          <>
            <Key
              name="right"
              description="later range"
              onPress={() => timeRange.move(histogram.buckets, 1)}
            >
              range
            </Key>
            <Key
              name="left"
              description="earlier range"
              onPress={() => timeRange.move(histogram.buckets, -1)}
            />
          </>
        )}
        <Key name="s" onPress={() => setErrorsOnly((eo) => !eo)}>
          status
        </Key>
        <Key name="o" onPress={() => setSort((s) => getNextSort(TRACE_SORT_COLUMNS, s))}>
          sort
        </Key>
        <Key name="shift+o" onPress={() => setSort((s) => ({ ...s, descending: !s.descending }))}>
          reverse
        </Key>
      </KeyHints>
    </box>
  );
}

interface TracesHistogramProps {
  filters: TraceFilters;
  selected?: TimeRange;
}

function TracesHistogram({ filters, selected }: TracesHistogramProps) {
  const connection = useConnection();
  const { buckets, newestBucketMs } = useQueryData(traceHistogramOptions(connection, filters));

  return (
    <PaddedBox>
      <TimeHistogram
        title="Traces over time"
        buckets={buckets}
        newestBucketMs={newestBucketMs}
        selected={selected}
      />
    </PaddedBox>
  );
}
