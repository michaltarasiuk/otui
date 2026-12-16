import type { DuckDBConnection } from "@duckdb/node-api";
import { z } from "zod";

import receiverCounters from "#receiver/sql/receiverCounters.sql" with { type: "text" };
import { readRows } from "#telemetry/rows.ts";

const ReceiverCounters = z.object({
  total_rows: z.number(),
  last_received_age_ms: z.number().nullable(),
});
export type ReceiverCounters = z.infer<typeof ReceiverCounters>;

export async function readReceiverCounters(connection: DuckDBConnection, listenUrl: string) {
  const [counters] = await readRows(connection, receiverCounters, { listenUrl }, ReceiverCounters);
  return counters;
}
