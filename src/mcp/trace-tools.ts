import type { DuckDBConnection } from "@duckdb/node-api";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import {
  readSpanContent,
  readTraceCount,
  readTraceList,
  readTraceSpans,
} from "#traces/read-traces.ts";
import {
  diffOperations,
  diffSpans,
  hasChanged,
  type OperationDiff,
  selfDelta,
  type SpanDiff,
} from "#traces/span-diff.ts";
import { traceDuration } from "#traces/span-tree.ts";
import type { Span, SpanContent } from "#traces/span.ts";
import { traceOutline } from "#traces/trace-outline.ts";
import { sameRoot, type Trace } from "#traces/trace.ts";
import { isDefined } from "#utils/is-defined.ts";

import {
  AttributeObject,
  attributeObject,
  emptyPage,
  errorResult,
  isoTime,
  jsonResult,
  Limit,
  listPage,
  Page,
  READ_ONLY,
  Search,
  textResult,
} from "./results.ts";

const MAX_TRACE_SPANS = 200;
const MAX_COMPARED_ROWS = 50;

const TraceList = Page.extend({
  traces: z.array(
    z.object({
      trace_id: z.string(),
      start_time: z.string().nullable(),
      service_name: z.string().nullable(),
      name: z.string(),
      span_count: z.number(),
      error_count: z.number(),
      duration_ms: z.number(),
      operation_span_id: z.string().optional(),
    }),
  ),
});

const TraceTotals = z.object({
  trace_id: z.string(),
  duration_ms: z.number(),
  span_count: z.number(),
  error_count: z.number(),
});

const Comparison = z.object({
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

const SpanDetails = z.object({
  span_id: z.string(),
  name: z.string(),
  service_name: z.string().nullable(),
  kind: z.string(),
  duration_ms: z.number(),
  is_error: z.boolean(),
  status_message: z.string().nullable(),
  scope: z.object({
    name: z.string().nullable(),
    version: z.string().nullable(),
    attributes: AttributeObject,
  }),
  attributes: AttributeObject,
  resource: AttributeObject,
  events: z.array(
    z.object({ name: z.string(), offset_ms: z.number().nullable(), attributes: AttributeObject }),
  ),
  links: z.array(
    z.object({
      trace_id: z.string(),
      span_id: z.string(),
      stored: z.boolean(),
      attributes: AttributeObject,
    }),
  ),
});

function descending<T>(column: T) {
  return { column, descending: true };
}

function traceSummary({ operation_span_id, ...trace }: Trace) {
  return {
    ...trace,
    start_time: isoTime(trace.start_time),
    ...(isDefined(operation_span_id) ? { operation_span_id } : {}),
  };
}

function spanSummary(span: Span, content: SpanContent) {
  return {
    span_id: span.span_id,
    name: span.name,
    service_name: span.service_name,
    kind: span.kind,
    duration_ms: span.duration_ms,
    is_error: span.is_error,
    status_message: span.status_message,
    scope: {
      name: content.scope_name,
      version: content.scope_version,
      attributes: attributeObject(content.scope_attributes),
    },
    attributes: attributeObject(content.attributes),
    resource: attributeObject(content.resource_attributes),
    events: content.events.map((event) => ({
      name: event.name,
      offset_ms: event.offset_ms,
      attributes: attributeObject(event.attributes),
    })),
    links: content.links.map((link) => ({
      trace_id: link.trace_id,
      span_id: link.span_id,
      stored: link.has_trace,
      attributes: attributeObject(link.attributes),
    })),
  };
}

function traceTotals(traceId: string, spans: Span[]) {
  return {
    trace_id: traceId,
    duration_ms: traceDuration(spans),
    span_count: spans.length,
    error_count: spans.filter((span) => span.is_error).length,
  };
}

function spanChange(row: SpanDiff) {
  if (!isDefined(row.before)) {
    return "added";
  }
  return isDefined(row.after) ? "changed" : "removed";
}

function spanDiffSummary(row: SpanDiff) {
  return {
    name: row.name,
    service: row.serviceName,
    depth: row.depth,
    change: spanChange(row),
    before_span_id: row.before?.span_id ?? null,
    after_span_id: row.after?.span_id ?? null,
    before_self_ms: row.beforeSelfMs,
    after_self_ms: row.afterSelfMs,
    self_delta_ms: selfDelta(row),
  };
}

function operationDiffSummary(operation: OperationDiff) {
  return {
    name: operation.name,
    service: operation.serviceName,
    before_count: operation.beforeCount,
    after_count: operation.afterCount,
    before_self_ms: operation.beforeMs,
    after_self_ms: operation.afterMs,
  };
}

export function registerTraceTools(server: McpServer, connection: DuckDBConnection) {
  server.registerTool(
    "list_traces",
    {
      title: "List traces",
      description: "Lists traces that have their root span, newest or slowest first.",
      inputSchema: z.strictObject({
        search: Search,
        service: z.string().optional().describe("Only traces with a span from this service"),
        operation: z
          .string()
          .optional()
          .describe("Needs service. Only traces with a server or consumer span of this name"),
        errors_only: z.boolean().default(false).describe("Only traces with a failed span"),
        sort: z
          .enum(["start_time", "duration_ms", "span_count", "error_count"])
          .default("start_time")
          .describe("Newest start, longest duration, most spans, or most errors first"),
        limit: Limit,
      }),
      outputSchema: TraceList,
      annotations: READ_ONLY,
    },
    async ({ search, service, operation, errors_only, sort, limit }) => {
      if (isDefined(operation) && !isDefined(service)) {
        return errorResult(
          "operation needs service: an operation is a span name within one service.",
        );
      }
      const query = {
        search,
        errorsOnly: errors_only,
        serviceName: service,
        operationName: operation,
        sort: descending(sort),
      };
      const traces = await readTraceList(connection, query, limit + 1);
      const { rows, ...page } =
        traces.length === 0
          ? emptyPage("trace", await readTraceCount(connection))
          : listPage(
              traces.map((trace) => traceSummary(trace)),
              limit,
              "trace",
            );
      return jsonResult({ traces: rows, ...page });
    },
  );

  server.registerTool(
    "get_trace",
    {
      title: "Get a trace",
      description:
        "Shows the span tree of a trace. Each span has its name, service, kind, duration, " +
        "start time from the trace start, ID, and error status. The critical path is marked. " +
        "For large traces, only the critical path and the spans with errors are shown. " +
        "Use get_span to see a span's attributes, events, and links.",
      inputSchema: z.strictObject({
        trace_id: z.string().describe("Trace ID, as list_traces or list_logs returns it"),
      }),
      annotations: READ_ONLY,
    },
    async ({ trace_id }) => {
      const spans = await readTraceSpans(connection, trace_id);
      if (spans.length === 0) {
        return errorResult(
          `No spans stored for trace ${trace_id}. list_traces returns the stored trace IDs.`,
        );
      }
      return textResult(traceOutline(trace_id, spans, MAX_TRACE_SPANS));
    },
  );

  server.registerTool(
    "compare_traces",
    {
      title: "Compare two traces",
      description:
        "Compares two traces that start with the same root span. " +
        "It matches spans by service, name, and place in the tree. " +
        "It lists, in tree order, the spans whose self time changed by more than 10%, " +
        "and the spans that only one trace has. " +
        "Self time is a span's duration minus the time spent in its children. " +
        "operations adds up self time for each service and name, biggest change first, " +
        "to show where the time went. " +
        "To find traces with the same root span, use list_traces with service and operation.",
      inputSchema: z.strictObject({
        before_trace_id: z.string().describe("The first trace, for example a fast one"),
        after_trace_id: z.string().describe("The second trace, for example a slow one"),
      }),
      outputSchema: Comparison,
      annotations: READ_ONLY,
    },
    async ({ before_trace_id, after_trace_id }) => {
      const [before, after] = await Promise.all([
        readTraceSpans(connection, before_trace_id),
        readTraceSpans(connection, after_trace_id),
      ]);
      const missing = [
        ...(before.length === 0 ? [before_trace_id] : []),
        ...(after.length === 0 ? [after_trace_id] : []),
      ];
      if (missing.length > 0) {
        return errorResult(
          `No spans stored for trace ${missing.join(" or ")}. ` +
            "list_traces returns the stored trace IDs.",
        );
      }
      const [beforeRoot] = before;
      const [afterRoot] = after;
      if (!isDefined(beforeRoot) || !isDefined(afterRoot) || !sameRoot(beforeRoot, afterRoot)) {
        return errorResult(
          "The traces start with different root spans, so they don't compare. " +
            "list_traces with service and operation finds traces with the same root span.",
        );
      }
      const changed = diffSpans(before, after).filter((row) => hasChanged(row));
      const operations = diffOperations(before, after);
      return jsonResult({
        before: traceTotals(before_trace_id, before),
        after: traceTotals(after_trace_id, after),
        changed_spans: changed.slice(0, MAX_COMPARED_ROWS).map((row) => spanDiffSummary(row)),
        changed_spans_hidden: Math.max(0, changed.length - MAX_COMPARED_ROWS),
        operations: operations
          .slice(0, MAX_COMPARED_ROWS)
          .map((operation) => operationDiffSummary(operation)),
        operations_hidden: Math.max(0, operations.length - MAX_COMPARED_ROWS),
      });
    },
  );

  server.registerTool(
    "get_span",
    {
      title: "Get a span",
      description:
        "Shows a span's name, service, kind, duration, and status, " +
        "with its attributes, resource attributes, scope, events, and links.",
      inputSchema: z.strictObject({
        trace_id: z.string().describe("ID of the span's trace"),
        span_id: z.string().describe("Span ID, as get_trace or list_logs returns it"),
      }),
      outputSchema: SpanDetails,
      annotations: READ_ONLY,
    },
    async ({ trace_id, span_id }) => {
      const [spans, content] = await Promise.all([
        readTraceSpans(connection, trace_id),
        readSpanContent(connection, trace_id, span_id),
      ]);
      const span = spans.find((candidate) => candidate.span_id === span_id);
      if (!isDefined(span) || !isDefined(content)) {
        return errorResult(
          `No span ${span_id} stored in trace ${trace_id}. ` +
            "get_trace lists the span IDs of a trace.",
        );
      }
      return jsonResult(spanSummary(span, content));
    },
  );
}
