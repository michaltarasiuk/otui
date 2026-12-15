import { usePrefetchQuery, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";

import { useConnection } from "#query/ConnectionContext.ts";
import { useLiveQuery } from "#query/useLiveQuery.ts";
import type { TimeRange } from "#telemetry/timeBuckets.ts";
import { useAvailableSize } from "#ui/AvailableSizeContext.tsx";
import { Meta } from "#ui/Details.tsx";
import { HistogramBoundary } from "#ui/histogram/HistogramBoundary.tsx";
import { RangeKeys } from "#ui/histogram/RangeKeys.tsx";
import { timeRangeLabel } from "#ui/histogram/timeColumns.ts";
import { fitsHistogram, TimeHistogram } from "#ui/histogram/TimeHistogram.tsx";
import { useTimeRange } from "#ui/histogram/useTimeRange.ts";
import { BackKey } from "#ui/keys/BackKey.tsx";
import { CopyKey } from "#ui/keys/Clipboard.tsx";
import { ErrorKeys, Key, KeyHints, SortKeys } from "#ui/keys/KeyHints.tsx";
import { PageBody } from "#ui/PageBody.tsx";
import { Chip, Count, PageHeader } from "#ui/PageHeader.tsx";
import { Placeholder } from "#ui/Placeholder.tsx";
import { useNavigate } from "#ui/router.tsx";
import { SearchInput } from "#ui/search/SearchInput.tsx";
import { SearchKeys } from "#ui/search/SearchKeys.tsx";
import { useSearchField } from "#ui/search/useSearchField.ts";
import { useTable } from "#ui/table/useTable.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { formatShownCount } from "#utils/number.ts";
import { formatDuration } from "#utils/time.ts";

import { MarkKeys } from "./MarkKeys.tsx";
import { TRACE_SORT_COLUMNS, type Trace, type TraceSort } from "./trace.ts";
import type { TraceFilters, TraceListView } from "./traceData.ts";
import { useTraceMark } from "./TraceMarkContext.tsx";
import { traceListQuery, traceDurationQuery, traceHistogramQuery } from "./traceQueries.ts";
import { TraceTable } from "./TraceTable.tsx";

function hasErrors(trace: Trace) {
  return trace.error_count > 0;
}

interface TracesHistogramProps {
  filters: TraceFilters;
  selected?: TimeRange;
}

function TracesHistogram({ filters, selected }: TracesHistogramProps) {
  const connection = useConnection();
  const { buckets, newestBucketMs } = useLiveQuery(traceHistogramQuery(connection, filters));

  return (
    <TimeHistogram
      title="Traces over time"
      occupied={buckets}
      newestBucketMs={newestBucketMs}
      selected={selected}
    />
  );
}

export function TracesPage() {
  const navigate = useNavigate();
  const connection = useConnection();
  const { marked, mark, unmark } = useTraceMark();
  const { height = 0 } = useAvailableSize();
  const search = useSearchField();
  const [showErrorsOnly, setShowErrorsOnly] = useState(false);
  const deferredShowErrorsOnly = useDeferredValue(showErrorsOnly);
  const timeRange = useTimeRange();
  const [sort, setSort] = useState<TraceSort>({ column: "start_time", descending: true });
  const deferredSort = useDeferredValue(sort);

  const filters: TraceFilters = { search: search.deferredText, errorsOnly: deferredShowErrorsOnly };
  const view: TraceListView = {
    filters,
    timeRange: timeRange.deferredSelected,
    sort: deferredSort,
  };
  usePrefetchQuery(traceHistogramQuery(connection, filters));
  const traceList = useSuspenseQuery(traceListQuery(connection, view));
  const histogram = useQuery(traceHistogramQuery(connection, filters)).data;

  const { traces, totalCount } = traceList.data;

  const table = useTable({ data: traces, getRowId: (trace) => trace.trace_id });
  const selected = table.selected;
  const markedTraceId = marked?.traceId;
  const markedDurationOptions = traceDurationQuery(connection, markedTraceId ?? "");
  const markedDuration = useQuery({ ...markedDurationOptions, enabled: isDefined(markedTraceId) });
  const isMarkedStored = isDefined(markedDuration.data);

  const isFiltered =
    search.deferredText !== "" || deferredShowErrorsOnly || isDefined(timeRange.deferredSelected);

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
                {markedDuration.isError
                  ? " (failed to load)"
                  : isDefined(markedDuration.data) && ` ${formatDuration(markedDuration.data)}`}
              </Chip>
            )}
            <Count>{formatShownCount(traces.length, totalCount, "trace")}</Count>
          </Meta>
        </PageHeader>
        {fitsHistogram(height, 6) && (
          <HistogramBoundary>
            <TracesHistogram filters={filters} selected={timeRange.selected} />
          </HistogramBoundary>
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
        <SearchInput search={search} placeholder="trace name, service, ID or key=value" />
        <SearchKeys search={search} />
        {isDefined(selected) && (
          <>
            <Key
              name="return"
              onPress={() =>
                navigate({
                  to: "/traces/$traceId",
                  params: { traceId: selected.trace_id },
                  search: { spanId: selected.operation_span_id ?? undefined },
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
              onMark={mark}
              onUnmark={unmark}
            />
            <CopyKey name="y" text={selected.trace_id}>
              copy id
            </CopyKey>
          </>
        )}
        <ErrorKeys table={table} isError={(trace) => hasErrors(trace)} />
        {search.text === "" &&
          (isDefined(timeRange.selected) ? (
            <Key name="escape" onPress={() => timeRange.clear()}>
              any time
            </Key>
          ) : (
            <BackKey />
          ))}
        {isDefined(histogram) && histogram.buckets.length > 0 && (
          <RangeKeys timeRange={timeRange} occupied={histogram.buckets} />
        )}
        <Key name="s" onPress={() => setShowErrorsOnly((old) => !old)}>
          status
        </Key>
        <SortKeys columns={TRACE_SORT_COLUMNS} onChange={(action) => setSort(action)} />
      </KeyHints>
    </box>
  );
}
