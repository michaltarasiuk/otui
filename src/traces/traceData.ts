import type { DuckDBConnection } from "@duckdb/node-api";

import { readRows, readTotalCount } from "#telemetry/rows.ts";
import { searchParams } from "#telemetry/search.ts";
import {
  bucketParams,
  bucketStart,
  TimeBucket,
  type TimeRange,
  timeRangeParams,
} from "#telemetry/timeBuckets.ts";
import spanContent from "#traces/sql/spanContent.sql" with { type: "text" };
import spanMatches from "#traces/sql/spanMatches.sql" with { type: "text" };
import traceCount from "#traces/sql/traceCount.sql" with { type: "text" };
import traceHistogram from "#traces/sql/traceHistogram.sql" with { type: "text" };
import traceList from "#traces/sql/traceList.sql" with { type: "text" };
import traceSpans from "#traces/sql/traceSpans.sql" with { type: "text" };
import { sortParams } from "#ui/table/sort.ts";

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

function filterParams({ search, errorsOnly, service }: TraceFilters) {
  return {
    ...searchParams(search),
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
    ...filterParams(filters),
    ...timeRangeParams(timeRange),
    ...sortParams(sort),
    limit,
  };
  return readRows(connection, traceList, params, Trace);
}

export function readTraceCount(connection: DuckDBConnection) {
  return readTotalCount(connection, traceCount);
}

export async function readTraceHistogram(connection: DuckDBConnection, filters: TraceFilters) {
  const newestBucketMs = bucketStart(Date.now());
  const params = { ...filterParams(filters), ...bucketParams(newestBucketMs) };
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
  const params = { traceId, ...searchParams(search) };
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
