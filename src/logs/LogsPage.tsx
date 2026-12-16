import type { ScrollBoxRenderable } from "@opentui/core";
import { usePrefetchQuery, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useDeferredValue, useRef, useState } from "react";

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
import { ErrorKeys, Key, KeyHints, StepKeys } from "#ui/keys/KeyHints.tsx";
import { PageBody } from "#ui/PageBody.tsx";
import { Chip, Count, PageHeader } from "#ui/PageHeader.tsx";
import { Placeholder } from "#ui/Placeholder.tsx";
import { useCanGoBack, useNavigate, useSearch } from "#ui/router.tsx";
import { ScrollKeys } from "#ui/ScrollBox.tsx";
import { SearchInput } from "#ui/search/SearchInput.tsx";
import { SearchKeys } from "#ui/search/SearchKeys.tsx";
import { useSearchField } from "#ui/search/useSearchField.ts";
import { Split } from "#ui/Split.tsx";
import { useTable } from "#ui/table/useTable.ts";
import { cycle } from "#utils/collection.ts";
import { isDefined } from "#utils/isDefined.ts";
import { formatShownCount } from "#utils/number.ts";
import { shortId } from "#utils/text.ts";

import type { Log } from "./log.ts";
import type { LogFilters, LogListView } from "./logData.ts";
import { LogDetails } from "./LogDetails.tsx";
import { logListQuery, logHistogramQuery } from "./logQueries.ts";
import { LogTable } from "./LogTable.tsx";
import { isErrorLevel } from "./severity.ts";
import { severityColor } from "./severityColor.ts";

const MIN_SEVERITIES = [undefined, "DEBUG", "INFO", "WARN", "ERROR", "FATAL"] as const;
type MinSeverity = (typeof MIN_SEVERITIES)[number];

function isError(log: Log) {
  return isErrorLevel(log.severity);
}

interface LogsHistogramProps {
  filters: LogFilters;
  selected?: TimeRange;
}

function LogsHistogram({ filters, selected }: LogsHistogramProps) {
  const connection = useConnection();
  const { buckets, newestBucketMs } = useLiveQuery(logHistogramQuery(connection, filters));

  return (
    <TimeHistogram
      title="Logs over time"
      filled={buckets}
      newestBucketMs={newestBucketMs}
      selected={selected}
    />
  );
}

export function LogsPage() {
  const { traceId, spanId } = useSearch({ from: "/logs" });
  const navigate = useNavigate();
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
  usePrefetchQuery(logHistogramQuery(connection, filters));
  const logList = useSuspenseQuery(logListQuery(connection, view));
  const histogram = useQuery(logHistogramQuery(connection, filters)).data;

  const { logs, totalCount } = logList.data;

  const table = useTable({ data: logs, getRowId: (log) => log.log_id });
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
        <PageHeader>
          <Meta>
            {isDefined(traceId) && <Chip>trace {shortId(traceId)}</Chip>}
            {isDefined(spanId) && <Chip>span {shortId(spanId)}</Chip>}
            {isDefined(minSeverity) && (
              <Chip color={severityColor(minSeverity)}>≥ {minSeverity}</Chip>
            )}
            {isDefined(timeRange.selected) && <Chip>{timeRangeLabel(timeRange.selected)}</Chip>}
            <Count>{formatShownCount(logs.length, totalCount, "log")}</Count>
          </Meta>
        </PageHeader>
        {fitsHistogram(height, 12) && (
          <HistogramBoundary>
            <LogsHistogram filters={filters} selected={timeRange.selected} />
          </HistogramBoundary>
        )}
        {logList.isError ? (
          <Placeholder text="Failed to load logs" variant="error" />
        ) : !isDefined(selected) ? (
          <Placeholder text={isFiltered ? "No logs match" : "Waiting for logs..."} />
        ) : (
          <Split>
            <LogTable table={table} />
            <LogDetails key={selected.log_id} ref={detailsRef} log={selected} />
          </Split>
        )}
      </PageBody>
      <KeyHints>
        <SearchInput search={search} placeholder="body, service, trace ID, or key=value" />
        <SearchKeys search={search} />
        <ErrorKeys table={table} isError={(log) => isError(log)} />
        {isDefined(selectedTrace) && (
          <>
            <Key
              name="return"
              onPress={() =>
                navigate({
                  to: "/traces/$traceId",
                  params: { traceId: selectedTrace.traceId },
                  search: { spanId: selectedTrace.spanId ?? undefined },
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
                  ? navigate({ to: "/logs", replace: true })
                  : navigate({
                      to: "/logs",
                      search: { traceId: selectedTrace.traceId },
                      replace: true,
                    })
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
              <Key name="escape" onPress={() => navigate({ to: "/logs", replace: true })}>
                all logs
              </Key>
            )
          ))}
        {isDefined(histogram) && histogram.buckets.length > 0 && (
          <RangeKeys timeRange={timeRange} filled={histogram.buckets} />
        )}
        <StepKeys
          forward="s"
          backward="shift+s"
          forwardDescription="raise the minimum severity"
          backwardDescription="lower the minimum severity"
          onStep={(step) => setMinSeverity((old) => cycle(MIN_SEVERITIES, old, step))}
        >
          severity
        </StepKeys>
        {isDefined(selected) && <ScrollKeys target={detailsRef} />}
      </KeyHints>
    </box>
  );
}
