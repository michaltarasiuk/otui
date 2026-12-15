import type { DuckDBConnection } from "@duckdb/node-api";

import { readSpans } from "#traces/traceData.ts";
import { isDefined } from "#utils/isDefined.ts";

export async function readTrace(connection: DuckDBConnection, traceId: string) {
  const spans = await readSpans(connection, traceId);
  const root = spans.find((span) => !isDefined(span.parent_span_id)) ?? spans[0];

  if (!isDefined(root)) {
    throw new Error(
      `No spans stored for trace ${traceId}. list_traces returns the stored trace IDs.`,
    );
  }

  return { root, spans };
}
