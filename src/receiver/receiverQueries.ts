import type { DuckDBConnection } from "@duckdb/node-api";
import { queryOptions } from "@tanstack/react-query";

import { readReceiver } from "./receiverData.ts";

export function receiverQuery(connection: DuckDBConnection, listenUrl: string) {
  return queryOptions({
    queryKey: ["receiver", listenUrl],
    queryFn: async () => (await readReceiver(connection, listenUrl)) ?? null,
  });
}
