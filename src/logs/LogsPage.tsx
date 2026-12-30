import type { ScrollBoxRenderable } from "@opentui/core";
import { usePrefetchQuery, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useDeferredValue, useRef, useState } from "react";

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
import { useCanGoBack, useRouter } from "#ui/router.tsx";
import { ScrollKeys } from "#ui/ScrollBox.tsx";
import { Search } from "#ui/search/Search.tsx";
import { useSearchField } from "#ui/search/useSearchField.ts";
import { SplitPane } from "#ui/SplitPane.tsx";
import { useTable } from "#ui/table/useTable.ts";
import { formatFilteredCount, shortenId } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";
import { cycle } from "#utils/list.ts";

import type { Log } from "./log.ts";
import type { LogFilters, LogListView } from "./logData.ts";
import { LogDetails } from "./LogDetails.tsx";
import { logListOptions, logHistogramOptions } from "./logQueries.ts";
import { LogTable } from "./LogTable.tsx";
import { isErrorLevel } from "./severity.ts";
import { getSeverityColor } from "./severityColor.ts";

const MIN_SEVERITIES = [undefined, "DEBUG", "INFO", "WARN", "ERROR", "FATAL"] as const;
type MinSeverity = (typeof MIN_SEVERITIES)[number];

function isError(log: Log) {
  return isErrorLevel(log.severity);
}

interface LogsPageProps {
  traceId?: string;
  spanId?: string;
}

export function LogsPage({ traceId, spanId }: LogsPageProps) {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const connection = useConnection();
  const { height = 0 } = useAvailableSize();
  const search = useSearchField();
  const [minSeverity, setMinSeverity] = useState<MinSeverity>(undefined);
  const deferredMinSeverity = useDeferredValue(minSeverity);
  const timeRange = useTimeRange();
  const detailsRef = useRef<ScrollBoxRenderable>(null);

  const filters: LogFilters = {
    search: search.deferredText,
    minSeverity: deferredMinSeverity,
    traceId,
    spanId,
  };
  const view: LogListView = { filters, timeRange: timeRange.deferredSelected };
  usePrefetchQuery(logHistogramOptions(connection, filters));
  const logList = useSuspenseQuery(logListOptions(connection, view));
  const histogram = useQuery(logHistogramOptions(connection, filters)).data;

  const { logs, totalCount } = logList.data;

  const table = useTable({
    rows: logs,
    getId(log) {
      return log.log_id;
    },
  });
  const selected = table.selected;
  const selectedTrace =
    isDefined(selected) && isDefined(selected.trace_id)
      ? { traceId: selected.trace_id, spanId: selected.span_id }
      : undefined;

  const isFiltered =
    search.deferredText !== "" ||
    isDefined(deferredMinSeverity) ||
    isDefined(traceId) ||
    isDefined(timeRange.deferredSelected);

  return (
    <box flexGrow={1}>
      <PageBody>
        <FilterBar>
          {isDefined(traceId) && <Badge>trace {shortenId(traceId)}</Badge>}
          {isDefined(spanId) && <Badge>span {shortenId(spanId)}</Badge>}
          {isDefined(minSeverity) && (
            <Badge color={getSeverityColor(minSeverity)}>≥ {minSeverity}</Badge>
          )}
          {isDefined(timeRange.selected) && <Badge>{formatTimeRange(timeRange.selected)}</Badge>}
          <ResultCount>{formatFilteredCount(logs.length, totalCount, "log")}</ResultCount>
        </FilterBar>
        {canFitHistogram(height, 12) && (
          <HistogramErrorBoundary>
            <LogsHistogram filters={filters} selected={timeRange.selected} />
          </HistogramErrorBoundary>
        )}
        {logList.isError ? (
          <Placeholder text="Failed to load logs" variant="error" />
        ) : !isDefined(selected) ? (
          <Placeholder text={isFiltered ? "No logs match" : "Waiting for logs..."} />
        ) : (
          <SplitPane>
            <LogTable table={table} />
            <LogDetails key={selected.log_id} ref={detailsRef} log={selected} />
          </SplitPane>
        )}
      </PageBody>
      <KeyHints>
        <Search search={search} placeholder="body, service, trace ID, or key=value" />
        {table.rows.some((log) => isError(log)) && (
          <>
            <Key name="e" onPress={() => table.moveToMatch(1, (log) => isError(log))}>
              next error
            </Key>
            <Key
              name="shift+e"
              description="previous error"
              onPress={() => table.moveToMatch(-1, (log) => isError(log))}
            />
          </>
        )}
        {isDefined(selectedTrace) && (
          <>
            <Key
              name="return"
              onPress={() =>
                router.push({
                  page: "trace",
                  traceId: selectedTrace.traceId,
                  spanId: selectedTrace.spanId ?? undefined,
                })
              }
            >
              open trace
            </Key>
            <Key
              name="t"
              description={
                traceId === selectedTrace.traceId
                  ? "show all logs"
                  : "show only the logs in this trace"
              }
              onPress={() =>
                traceId === selectedTrace.traceId
                  ? router.replace({ page: "logs" })
                  : router.replace({ page: "logs", traceId: selectedTrace.traceId })
              }
            >
              trace
            </Key>
          </>
        )}
        {isDefined(selected) && isDefined(selected.body) && (
          <CopyKey name="y" text={selected.body}>
            copy body
          </CopyKey>
        )}
        {search.text === "" &&
          (isDefined(timeRange.selected) ? (
            <Key name="escape" onPress={() => timeRange.clear()}>
              any time
            </Key>
          ) : canGoBack ? (
            <BackKey />
          ) : (
            isDefined(traceId) && (
              <Key name="escape" onPress={() => router.replace({ page: "logs" })}>
                all logs
              </Key>
            )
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
        <Key
          name="s"
          description="raise the minimum severity"
          onPress={() => setMinSeverity((ms) => cycle(MIN_SEVERITIES, ms, 1))}
        >
          severity
        </Key>
        <Key
          name="shift+s"
          description="lower the minimum severity"
          onPress={() => setMinSeverity((ms) => cycle(MIN_SEVERITIES, ms, -1))}
        />
        {isDefined(selected) && <ScrollKeys target={detailsRef} />}
      </KeyHints>
    </box>
  );
}

interface LogsHistogramProps {
  filters: LogFilters;
  selected?: TimeRange;
}

function LogsHistogram({ filters, selected }: LogsHistogramProps) {
  const connection = useConnection();
  const { buckets, newestBucketMs } = useQueryData(logHistogramOptions(connection, filters));

  return (
    <PaddedBox>
      <TimeHistogram
        title="Logs over time"
        buckets={buckets}
        newestBucketMs={newestBucketMs}
        selected={selected}
      />
    </PaddedBox>
  );
}
