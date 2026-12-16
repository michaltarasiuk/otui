import type { DuckDBConnection, DuckDBValue } from "@duckdb/node-api";
import { z } from "zod";

import { isDefined } from "#utils/isDefined.ts";

const TotalCount = z.object({ total_count: z.number() });

export async function readRows<T extends z.ZodType>(
  connection: DuckDBConnection,
  sql: string,
  params: Record<string, DuckDBValue>,
  rowSchema: T,
) {
  const reader = await connection.runAndReadAll(sql, params);
  return z.array(rowSchema).parse(reader.getRowObjectsJS());
}

export async function readTotalCount(connection: DuckDBConnection, sql: string) {
  const [row] = await readRows(connection, sql, {}, TotalCount);
  if (!isDefined(row)) {
    throw new Error("The count query returned no rows");
  }
  return row.total_count;
}
