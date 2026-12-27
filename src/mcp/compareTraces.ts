import type { DuckDBConnection } from "@duckdb/node-api";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { diffOperations, diffSpans, hasChanged, getSelfDelta } from "#traces/spanDiff.ts";
import { getErrorCount, getTraceDuration } from "#traces/spanTree.ts";
import { hasSameRoot } from "#traces/trace.ts";

import { readTrace } from "./readTrace.ts";
import { READ_ONLY, createJsonResult } from "./tool.ts";

const MAX_ROWS = 50;

const TraceTotals = z.object({
  trace_id: z.string(),
  duration_ms: z.number(),
  span_count: z.number(),
  error_count: z.number(),
});

const Input = z.strictObject({
  before_trace_id: z.string().describe("The first trace, for example a fast one"),
  after_trace_id: z.string().describe("The second trace, for example a slow one"),
});

const Output = z.object({
  before: TraceTotals,
  after: TraceTotals,
  changed_spans: z.array(
    z.object({
      name: z.string(),
      service: z.string().nullable(),
      depth: z.number(),
      change: z.enum(["added", "changed", "removed"]),
      before_span_id: z.string().nullable(),
      after_span_id: z.string().nullable(),
      before_self_ms: z.number(),
      after_self_ms: z.number(),
      self_delta_ms: z.number(),
    }),
  ),
  changed_spans_hidden: z.number(),
  operations: z.array(
    z.object({
      name: z.string(),
      service: z.string().nullable(),
      before_count: z.number(),
      after_count: z.number(),
      before_self_ms: z.number(),
      after_self_ms: z.number(),
    }),
  ),
  operations_hidden: z.number(),
});

export function registerCompareTracesTool(server: McpServer, connection: DuckDBConnection) {
  server.registerTool(
    "compare_traces",
    {
      title: "Compare two traces",
      description:
        "Compare two traces that start with the same root span, to see where the time went. " +
        "changed_spans has the spans whose self time changed by more than 10%, or that only one trace has. " +
        "operations adds up self time for each service and span name, biggest change first. " +
        "Self time is a span's duration minus the time spent in its children. " +
        "To find traces with the same root span, use list_traces with service and operation.",
      inputSchema: Input,
      outputSchema: Output,
      annotations: READ_ONLY,
    },
    async ({ before_trace_id, after_trace_id }) => {
      const [before, after] = await Promise.all([
        readTrace(connection, before_trace_id),
        readTrace(connection, after_trace_id),
      ]);

      if (!hasSameRoot(before.root, after.root)) {
        throw new Error(
          "The traces start with different root spans, so they can't be compared. " +
            "list_traces with service and operation finds traces with the same root span.",
        );
      }

      const changedSpans = diffSpans(before.spans, after.spans).filter((diff) => hasChanged(diff));
      const operations = diffOperations(before.spans, after.spans);

      return createJsonResult({
        before: {
          trace_id: before_trace_id,
          duration_ms: getTraceDuration(before.spans),
          span_count: before.spans.length,
          error_count: getErrorCount(before.spans),
        },
        after: {
          trace_id: after_trace_id,
          duration_ms: getTraceDuration(after.spans),
          span_count: after.spans.length,
          error_count: getErrorCount(after.spans),
        },
        changed_spans: changedSpans
          .slice(0, MAX_ROWS)
          .map((diff) => ({
            name: diff.name,
            service: diff.serviceName,
            depth: diff.depth,
            change: diff.change,
            before_span_id: diff.before?.span_id ?? null,
            after_span_id: diff.after?.span_id ?? null,
            before_self_ms: diff.beforeSelfMs,
            after_self_ms: diff.afterSelfMs,
            self_delta_ms: getSelfDelta(diff),
          })),
        changed_spans_hidden: Math.max(changedSpans.length - MAX_ROWS, 0),
        operations: operations
          .slice(0, MAX_ROWS)
          .map((diff) => ({
            name: diff.name,
            service: diff.serviceName,
            before_count: diff.beforeCount,
            after_count: diff.afterCount,
            before_self_ms: diff.beforeSelfMs,
            after_self_ms: diff.afterSelfMs,
          })),
        operations_hidden: Math.max(operations.length - MAX_ROWS, 0),
      });
    },
  );
}
