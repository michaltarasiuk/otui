import type { DuckDBConnection } from "@duckdb/node-api";
import { queryOptions } from "@tanstack/react-query";

import { isDefined } from "#utils/isDefined.ts";

import type { Span } from "./span.ts";
import { getTraceDuration } from "./spanTree.ts";
import {
  readSpanContent,
  readSpanMatches,
  readSpans,
  readTraceCount,
  readTraceHistogram,
  readTraces,
  type SpanIds,
  type TraceFilters,
  type TraceListView,
} from "./traceData.ts";

const TRACE_LIMIT = 500;

export function traceListQuery(connection: DuckDBConnection, view: TraceListView) {
  return queryOptions({
    queryKey: ["traces", "list", view],
    async queryFn() {
      const [traces, totalCount] = await Promise.all([
        readTraces(connection, view, TRACE_LIMIT),
        readTraceCount(connection),
      ]);
      return { traces, totalCount };
    },
  });
}

export function traceHistogramQuery(connection: DuckDBConnection, filters: TraceFilters) {
  return queryOptions({
    queryKey: ["traces", "histogram", filters],
    queryFn() {
      return readTraceHistogram(connection, filters);
    },
  });
}

export function spansQuery(connection: DuckDBConnection, traceId: string) {
  return queryOptions({
    queryKey: ["traces", traceId, "spans"],
    queryFn() {
      return readSpans(connection, traceId);
    },
  });
}

export function traceDurationQuery(connection: DuckDBConnection, traceId: string) {
  return queryOptions({ ...spansQuery(connection, traceId), select: getStoredDuration });
}

export function spanMatchesQuery(connection: DuckDBConnection, traceId: string, search: string) {
  return queryOptions({
    queryKey: ["traces", traceId, "matches", search],
    queryFn() {
      return search.trim() === "" ? null : readSpanMatches(connection, traceId, search);
    },
    select: getMatchedSpanIds,
  });
}

export function spanContentQuery(connection: DuckDBConnection, { traceId, spanId }: SpanIds) {
  return queryOptions({
    queryKey: ["traces", traceId, "content", spanId],
    async queryFn() {
      return (await readSpanContent(connection, { traceId, spanId })) ?? null;
    },
  });
}

function getStoredDuration(spans: Span[]) {
  return spans.length > 0 ? getTraceDuration(spans) : undefined;
}

function getMatchedSpanIds(spanIds: string[] | null) {
  return isDefined(spanIds) ? new Set(spanIds) : undefined;
}
