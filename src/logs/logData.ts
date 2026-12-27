import type { DuckDBConnection } from "@duckdb/node-api";

import logCount from "#logs/sql/logCount.sql" with { type: "text" };
import logHistogram from "#logs/sql/logHistogram.sql" with { type: "text" };
import logList from "#logs/sql/logList.sql" with { type: "text" };
import { readRows, readTotalCount } from "#telemetry/rows.ts";
import { getSearchParams } from "#telemetry/search.ts";
import {
  getBucketParams,
  getBucketStart,
  TimeBucket,
  getTimeRangeParams,
  type TimeRange,
} from "#telemetry/timeBuckets.ts";
import { isDefined } from "#utils/isDefined.ts";

import { Log } from "./log.ts";
import { getMinSeverityNumber, type SeverityLevel } from "./severity.ts";

const ANY_SEVERITY_NUMBER = 0;

export interface LogFilters {
  search: string;
  minSeverity?: SeverityLevel;
  traceId?: string;
  spanId?: string;
}

export interface LogListView {
  filters: LogFilters;
  timeRange?: TimeRange;
}

function getFilterParams({ search, minSeverity, traceId, spanId }: LogFilters) {
  return {
    ...getSearchParams(search),
    minSeverityNumber: isDefined(minSeverity)
      ? getMinSeverityNumber(minSeverity)
      : ANY_SEVERITY_NUMBER,
    traceId: traceId ?? null,
    spanId: spanId ?? null,
  };
}

export function readLogs(
  connection: DuckDBConnection,
  { filters, timeRange }: LogListView,
  limit: number,
) {
  const params = { ...getFilterParams(filters), ...getTimeRangeParams(timeRange), limit };
  return readRows(connection, logList, params, Log);
}

export function readLogCount(connection: DuckDBConnection) {
  return readTotalCount(connection, logCount);
}

export async function readLogHistogram(connection: DuckDBConnection, filters: LogFilters) {
  const newestBucketMs = getBucketStart(Date.now());
  const params = {
    ...getFilterParams(filters),
    ...getBucketParams(newestBucketMs),
    errorSeverityNumber: getMinSeverityNumber("ERROR"),
  };
  const buckets = await readRows(connection, logHistogram, params, TimeBucket);
  return { buckets, newestBucketMs };
}
