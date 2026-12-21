import { usePrefetchQuery, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";

import { useConnection } from "#query/ConnectionContext.ts";
import { useLiveQuery } from "#query/useLiveQuery.ts";
import type { TimeRange } from "#telemetry/timeBuckets.ts";
import { useAvailableSize } from "#ui/AvailableSizeContext.tsx";
import { Line } from "#ui/Details.tsx";
import { HistogramBoundary } from "#ui/histogram/HistogramBoundary.tsx";
import { timeRangeLabel } from "#ui/histogram/timeColumns.ts";
import { fitsHistogram, TimeHistogram } from "#ui/histogram/TimeHistogram.tsx";
import { useTimeRange } from "#ui/histogram/useTimeRange.ts";
import { BackKey } from "#ui/keys/BackKey.tsx";
import { CopyKey } from "#ui/keys/Clipboard.tsx";
import { Key, KeyHints } from "#ui/keys/KeyHints.tsx";
import { PageBody } from "#ui/PageBody.tsx";
import { Chip, Count, PageHeader } from "#ui/PageHeader.tsx";
import { Placeholder } from "#ui/Placeholder.tsx";
import { useRouter } from "#ui/router.tsx";
import { SearchInput } from "#ui/search/SearchInput.tsx";
import { SearchKeys } from "#ui/search/SearchKeys.tsx";
import { useSearchField } from "#ui/search/useSearchField.ts";
import { useTable } from "#ui/table/useTable.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { formatShownCount } from "#utils/number.ts";
import { nextSort } from "#utils/sort.ts";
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
      filled={buckets}
      newestBucketMs={newestBucketMs}
      selected={selected}
    />
  );
}

export function TracesPage() {
  const router = useRouter();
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
  usePrefetchQuery(traceHistogramQuery(connection, filters));
  const traceList = useSuspenseQuery(traceListQuery(connection, view));
  const histogram = useQuery(traceHistogramQuery(connection, filters)).data;

  const { traces, totalCount } = traceList.data;

  const table = useTable({ rows: traces, getId: (trace) => trace.trace_id });
  const selected = table.selected;
  const markedTraceId = marked?.traceId;
  const durationOptions = traceDurationQuery(connection, markedTraceId ?? "");
  const markedDuration = useQuery({ ...durationOptions, enabled: isDefined(markedTraceId) });
  const markedStored = isDefined(markedDuration.data);

  const filtered =
    search.deferredText !== "" || deferredErrorsOnly || isDefined(timeRange.deferredSelected);

  return (
    <box flexGrow={1}>
      <PageBody>
        <PageHeader>
          <Line>
            {errorsOnly && <Chip color={THEME.textError}>errors only</Chip>}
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
          </Line>
        </PageHeader>
        {fitsHistogram(height, 6) && (
          <HistogramBoundary>
            <TracesHistogram filters={filters} selected={timeRange.selected} />
          </HistogramBoundary>
        )}
        {traceList.isError ? (
          <Placeholder text="Failed to load traces" variant="error" />
        ) : !isDefined(selected) ? (
          <Placeholder text={filtered ? "No traces match" : "Waiting for traces..."} />
        ) : (
          <TraceTable table={table} sort={deferredSort} />
        )}
      </PageBody>
      <KeyHints>
        <SearchInput search={search} placeholder="trace name, service, ID, or key=value" />
        <SearchKeys search={search} />
        {isDefined(selected) && (
          <>
            <Key
              name="return"
              onPress={() =>
                router.push({
                  page: "trace",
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
              marked={markedStored ? marked : undefined}
              onMark={mark}
              onUnmark={unmark}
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
              onPress={() => timeRange.step(histogram.buckets, 1)}
            >
              range
            </Key>
            <Key
              name="left"
              description="earlier range"
              onPress={() => timeRange.step(histogram.buckets, -1)}
            />
          </>
        )}
        <Key name="s" onPress={() => setErrorsOnly((old) => !old)}>
          status
        </Key>
        <Key name="o" onPress={() => setSort((old) => nextSort(TRACE_SORT_COLUMNS, old))}>
          sort
        </Key>
        <Key
          name="shift+o"
          onPress={() => setSort((old) => ({ ...old, descending: !old.descending }))}
        >
          reverse
        </Key>
      </KeyHints>
    </box>
  );
}
