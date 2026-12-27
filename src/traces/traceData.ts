import type { DuckDBConnection } from "@duckdb/node-api";

import { readRows, readTotalCount } from "#telemetry/rows.ts";
import { getSearchParams } from "#telemetry/search.ts";
import {
  getBucketParams,
  getBucketStart,
  TimeBucket,
  type TimeRange,
  getTimeRangeParams,
} from "#telemetry/timeBuckets.ts";
import spanContent from "#traces/sql/spanContent.sql" with { type: "text" };
import spanMatches from "#traces/sql/spanMatches.sql" with { type: "text" };
import traceCount from "#traces/sql/traceCount.sql" with { type: "text" };
import traceHistogram from "#traces/sql/traceHistogram.sql" with { type: "text" };
import traceList from "#traces/sql/traceList.sql" with { type: "text" };
import traceSpans from "#traces/sql/traceSpans.sql" with { type: "text" };
import { getSortParams } from "#ui/table/sort.ts";

import { Span, SpanContent } from "./span.ts";
import { Trace, type TraceSort } from "./trace.ts";

const SpanMatch = Span.pick({ span_id: true });

export interface TraceFilters {
  search: string;
  errorsOnly: boolean;
  service?: { name: string; operation?: string };
}

export interface TraceListView {
  filters: TraceFilters;
  timeRange?: TimeRange;
  sort: TraceSort;
}

function getFilterParams({ search, errorsOnly, service }: TraceFilters) {
  return {
    ...getSearchParams(search),
    errorsOnly,
    serviceName: service?.name ?? null,
    operationName: service?.operation ?? null,
  };
}

export function readTraces(
  connection: DuckDBConnection,
  { filters, timeRange, sort }: TraceListView,
  limit: number,
) {
  const params = {
    ...getFilterParams(filters),
    ...getTimeRangeParams(timeRange),
    ...getSortParams(sort),
    limit,
  };
  return readRows(connection, traceList, params, Trace);
}

export function readTraceCount(connection: DuckDBConnection) {
  return readTotalCount(connection, traceCount);
}

export async function readTraceHistogram(connection: DuckDBConnection, filters: TraceFilters) {
  const newestBucketMs = getBucketStart(Date.now());
  const params = { ...getFilterParams(filters), ...getBucketParams(newestBucketMs) };
  const buckets = await readRows(connection, traceHistogram, params, TimeBucket);
  return { buckets, newestBucketMs };
}

export function readSpans(connection: DuckDBConnection, traceId: string) {
  return readRows(connection, traceSpans, { traceId }, Span);
}

export async function readSpanMatches(
  connection: DuckDBConnection,
  traceId: string,
  search: string,
) {
  const params = { traceId, ...getSearchParams(search) };
  const matches = await readRows(connection, spanMatches, params, SpanMatch);
  return matches.map((match) => match.span_id);
}

export interface SpanIds {
  traceId: string;
  spanId: string;
}

export async function readSpanContent(connection: DuckDBConnection, { traceId, spanId }: SpanIds) {
  const [content] = await readRows(connection, spanContent, { traceId, spanId }, SpanContent);
  return content;
}
