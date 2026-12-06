import type { ScrollBoxRenderable } from "@opentui/core";
import { usePrefetchQuery, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useDeferredValue, useRef, useState } from "react";

import { useConnection } from "#query/connection.ts";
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
import { ErrorKeys, Key, KeyHints, StepKeys } from "#ui/keys/key-hints.tsx";
import { PauseKey } from "#ui/keys/pause.tsx";
import { PageBody } from "#ui/page-body.tsx";
import { Chip, Count, PageHeader } from "#ui/page-header.tsx";
import { Placeholder } from "#ui/placeholder.tsx";
import { ScrollKeys } from "#ui/scroll-box.tsx";
import { SearchInput } from "#ui/search/search-input.tsx";
import { SearchKeys } from "#ui/search/search-keys.tsx";
import { useSearch } from "#ui/search/use-search.ts";
import { Split } from "#ui/split.tsx";
import { useSelection } from "#ui/table/use-selection.ts";
import { cycle } from "#utils/cycle.ts";
import { isDefined } from "#utils/is-defined.ts";
import { formatShownCount } from "#utils/number.ts";
import { shortId } from "#utils/text.ts";

import { LogDetails } from "./log-details.tsx";
import { logListQuery, logTimelineQuery } from "./log-queries.ts";
import { LogTable } from "./log-table.tsx";
import type { Log } from "./log.ts";
import type { LogFilter } from "./read-logs.ts";
import { severityColor } from "./severity-color.ts";
import { isErrorLevel } from "./severity.ts";

const MIN_SEVERITIES = [undefined, "DEBUG", "INFO", "WARN", "ERROR", "FATAL"] as const;
type MinSeverity = (typeof MIN_SEVERITIES)[number];

const MIN_TABLE_AND_DETAILS_HEIGHT = 12;

function isError(log: Log) {
  return isErrorLevel(log.severity);
}

interface LogsHistogramProps {
  filter: LogFilter;
  selected?: HistogramRange;
}

function LogsHistogram({ filter, selected }: LogsHistogramProps) {
  const connection = useConnection();
  const { data: timeline } = useSuspenseQuery({
    ...logTimelineQuery(connection, filter),
    refetchOnMount: false,
  });

  return (
    <TimeHistogram
      title="Logs over time"
      occupied={timeline.occupied}
      newestBucketMs={timeline.newestBucketMs}
      selected={selected}
    />
  );
}

interface LogsPageProps {
  traceId?: string;
  spanId?: string;
  onTraceChange: (traceId: string | undefined) => void;
  onOpenTrace: (traceId: string, spanId: string | null) => void;
  onBack?: () => void;
}

export function LogsPage({ traceId, spanId, onTraceChange, onOpenTrace, onBack }: LogsPageProps) {
  const connection = useConnection();
  const { height = 0 } = useAvailableSize();
  const search = useSearch();
  const [minSeverity, setMinSeverity] = useState<MinSeverity>(undefined);
  const deferredMinSeverity = useDeferredValue(minSeverity);
  const timeRange = useTimeRange();
  const detailsRef = useRef<ScrollBoxRenderable>(null);

  const filter = { search: search.deferredText, minSeverity: deferredMinSeverity, traceId, spanId };
  const query = { ...filter, timeRange: timeRange.deferredSelected };
  usePrefetchQuery(logTimelineQuery(connection, filter));
  const logList = useSuspenseQuery(logListQuery(connection, query));
  const timeline = useQuery(logTimelineQuery(connection, filter)).data;

  const { logs, totalCount } = logList.data;

  const selection = useSelection(logs, (log) => log.log_id);
  const { selected } = selection;
  const selectedTrace =
    isDefined(selected) && isDefined(selected.trace_id)
      ? { traceId: selected.trace_id, spanId: selected.span_id }
      : undefined;

  const filtered =
    search.deferredText !== "" ||
    isDefined(deferredMinSeverity) ||
    isDefined(traceId) ||
    isDefined(timeRange.deferredSelected);
  const browsing = !search.isEditing;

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
        {fitsHistogram(height, MIN_TABLE_AND_DETAILS_HEIGHT) && (
          <FocusScope focused={browsing}>
            <HistogramBoundary>
              <LogsHistogram filter={filter} selected={timeRange.selected} />
            </HistogramBoundary>
          </FocusScope>
        )}
        {logList.isError ? (
          <Placeholder text="Failed to load logs" variant="error" />
        ) : !isDefined(selected) ? (
          <Placeholder text={filtered ? "No logs match" : "Waiting for logs..."} />
        ) : (
          <FocusScope focused={browsing}>
            <Split>
              <LogTable selection={selection} />
              <LogDetails key={selected.log_id} ref={detailsRef} log={selected} />
            </Split>
          </FocusScope>
        )}
      </PageBody>
      <KeyHints>
        <SearchInput search={search} placeholder="body, service, trace ID or key=value" />
        <SearchKeys search={search} />
        <FocusScope focused={browsing}>
          <ErrorKeys selection={selection} isError={(log) => isError(log)} />
          {isDefined(selectedTrace) && (
            <>
              <Key
                name="return"
                onPress={() => onOpenTrace(selectedTrace.traceId, selectedTrace.spanId)}
              >
                open trace
              </Key>
              <Key
                name="t"
                onPress={() =>
                  onTraceChange(
                    traceId === selectedTrace.traceId ? undefined : selectedTrace.traceId,
                  )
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
              isDefined(traceId) && (
                <Key name="escape" onPress={() => onTraceChange(undefined)}>
                  all logs
                </Key>
              )
            ))}
          {isDefined(timeline) && timeline.occupied.length > 0 && (
            <RangeKeys timeRange={timeRange} occupied={timeline.occupied} />
          )}
          <StepKeys
            forward="s"
            backwardDescription="lower severity"
            backward="shift+s"
            onStep={(step) =>
              setMinSeverity((minSeverity) => cycle(MIN_SEVERITIES, minSeverity, step))
            }
          >
            severity
          </StepKeys>
          {isDefined(selected) && <ScrollKeys target={detailsRef} />}
          <PauseKey />
        </FocusScope>
      </KeyHints>
    </box>
  );
}
