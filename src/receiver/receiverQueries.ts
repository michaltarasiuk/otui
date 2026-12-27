import type { DuckDBConnection } from "@duckdb/node-api";
import { queryOptions } from "@tanstack/react-query";

import { readReceiverCounters } from "./receiverData.ts";

export function receiverCountersOptions(connection: DuckDBConnection, listenUrl: string) {
  return queryOptions({
    queryKey: ["receiver", listenUrl],
    async queryFn() {
      return (await readReceiverCounters(connection, listenUrl)) ?? null;
    },
  });
}
