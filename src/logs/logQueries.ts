import type { DuckDBConnection } from "@duckdb/node-api";
import { queryOptions } from "@tanstack/react-query";

import {
  type LogFilters,
  type LogListView,
  readLogCount,
  readLogHistogram,
  readLogs,
} from "./logData.ts";

const LOG_LIMIT = 500;

export function logListOptions(connection: DuckDBConnection, view: LogListView) {
  return queryOptions({
    queryKey: ["logs", "list", view],
    async queryFn() {
      const [logs, totalCount] = await Promise.all([
        readLogs(connection, view, LOG_LIMIT),
        readLogCount(connection),
      ]);
      return { logs, totalCount };
    },
  });
}

export function logHistogramOptions(connection: DuckDBConnection, filters: LogFilters) {
  return queryOptions({
    queryKey: ["logs", "histogram", filters],
    queryFn() {
      return readLogHistogram(connection, filters);
    },
  });
}
