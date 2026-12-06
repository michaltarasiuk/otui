import { usePrefetchQuery, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";

import { useConnection } from "#query/connection.ts";
import { MarkKeys } from "#traces/mark-keys.tsx";
import type { TraceFilter } from "#traces/read-traces.ts";
import { traceListQuery, traceTimelineQuery } from "#traces/trace-queries.ts";
import { type MarkedTrace, TRACE_SORT_COLUMNS, type Trace, type TraceSort } from "#traces/trace.ts";
import { useAvailableSize } from "#ui/available-size.tsx";
import { Meta } from "#ui/details.tsx";
import type { HistogramRange } from "#ui/histogram/bars.ts";
import { HistogramBoundary } from "#ui/histogram/histogram-boundary.tsx";
import { RangeKeys } from "#ui/histogram/range-keys.tsx";
import { timeRangeLabel } from "#ui/histogram/time-columns.ts";
import { fitsHistogram, TimeHistogram } from "#ui/histogram/time-histogram.tsx";
import { useTimeRange } from "#ui/histogram/use-time-range.ts";
import { CopyKey } from "#ui/keys/clipboard.tsx";
import { FocusScope } from "#ui/keys/focus.tsx";
import { ErrorKeys, Key, KeyHints, SortKeys } from "#ui/keys/key-hints.tsx";
import { PauseKey } from "#ui/keys/pause.tsx";
import { PageBody } from "#ui/page-body.tsx";
import { Chip, Count, PageHeader } from "#ui/page-header.tsx";
import { Placeholder } from "#ui/placeholder.tsx";
import { SearchInput } from "#ui/search/search-input.tsx";
import { SearchKeys } from "#ui/search/search-keys.tsx";
import { useSearch } from "#ui/search/use-search.ts";
import { ServiceName } from "#ui/service-name.tsx";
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
  selected?: HistogramRange;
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
  service?: string;
  operation?: string;
  onServiceChange: (service: string | undefined) => void;
  marked?: MarkedTrace;
  onOpen: (traceId: string, spanId: string | null) => void;
  onMark: (marked: MarkedTrace | undefined) => void;
  onCompare: (before: string, after: string) => void;
  onBack?: () => void;
}

export function TracesPage({
  service,
  operation,
  onServiceChange,
  marked,
  onOpen,
  onMark,
  onCompare,
  onBack,
}: TracesPageProps) {
  const connection = useConnection();
  const { height = 0 } = useAvailableSize();
  const search = useSearch();
  const [errorsOnly, setErrorsOnly] = useState(false);
  const deferredErrorsOnly = useDeferredValue(errorsOnly);
  const timeRange = useTimeRange();
  const [sort, setSort] = useState<TraceSort>({
    column: isDefined(operation) ? "duration_ms" : "start_time",
    descending: true,
  });
  const deferredSort = useDeferredValue(sort);

  const filter = {
    search: search.deferredText,
    errorsOnly: deferredErrorsOnly,
    serviceName: service,
    operationName: operation,
  };
  const query = { ...filter, timeRange: timeRange.deferredSelected, sort: deferredSort };
  usePrefetchQuery(traceTimelineQuery(connection, filter));
  const traceList = useSuspenseQuery(traceListQuery(connection, query));
  const timeline = useQuery(traceTimelineQuery(connection, filter)).data;

  const { traces, totalCount } = traceList.data;

  const selection = useSelection(traces, (trace) => trace.trace_id);
  const { selected } = selection;
  const markedRow = traces.find((trace) => trace.trace_id === marked?.traceId);

  const filtered =
    search.deferredText !== "" ||
    deferredErrorsOnly ||
    isDefined(timeRange.deferredSelected) ||
    isDefined(service);
  const browsing = !search.isEditing;

  return (
    <box flexGrow={1}>
      <PageBody>
        <PageHeader>
          <Meta>
            {isDefined(service) && (
              <Chip>
                <ServiceName name={service} />
              </Chip>
            )}
            {isDefined(operation) && <Chip>{operation}</Chip>}
            {errorsOnly && <Chip color={THEME.textError}>errors only</Chip>}
            {isDefined(timeRange.selected) && <Chip>{timeRangeLabel(timeRange.selected)}</Chip>}
            {isDefined(markedRow) ? (
              <Chip>
                vs {markedRow.name} {formatDuration(markedRow.duration_ms)}
              </Chip>
            ) : (
              isDefined(marked) && <Chip>vs {marked.root.name}</Chip>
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
                marked={isDefined(markedRow) ? marked : undefined}
                onMark={onMark}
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
            ) : isDefined(onBack) ? (
              <Key name="escape" onPress={() => onBack()}>
                back
              </Key>
            ) : (
              isDefined(service) && (
                <Key name="escape" onPress={() => onServiceChange(undefined)}>
                  all traces
                </Key>
              )
            ))}
          {isDefined(timeline) && timeline.occupied.length > 0 && (
            <RangeKeys timeRange={timeRange} occupied={timeline.occupied} />
          )}
          <Key name="s" onPress={() => setErrorsOnly((errorsOnly) => !errorsOnly)}>
            status
          </Key>
          <SortKeys columns={TRACE_SORT_COLUMNS} onChange={(action) => setSort(action)} />
          <PauseKey />
        </FocusScope>
      </KeyHints>
    </box>
  );
}
