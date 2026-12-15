import type { DuckDBConnection } from "@duckdb/node-api";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import type { Span, SpanContent } from "#traces/span.ts";
import {
  diffOperations,
  diffSpans,
  hasChanged,
  selfDelta,
  spanChange,
  type OperationDiff,
  type SpanDiff,
} from "#traces/spanDiff.ts";
import { errorCount, traceDuration } from "#traces/spanTree.ts";
import { sameRoot, type Trace } from "#traces/trace.ts";
import { readSpanContent, readTraceCount, readTraces, readSpans } from "#traces/traceData.ts";
import { traceOutline } from "#traces/traceOutline.ts";
import { isDefined } from "#utils/isDefined.ts";

import {
  AttributeObject,
  attributeObject,
  emptyPage,
  isoTime,
  jsonResult,
  Limit,
  page,
  Page,
  READ_ONLY,
  Search,
  textResult,
  toolError,
} from "./results.ts";

const MAX_OUTLINE_SPANS = 200;
const MAX_COMPARISON_ROWS = 50;

const DIFFERENT_ROOTS =
  "The traces start with different root spans, so they don't compare. " +
  "list_traces with service and operation finds traces with the same root span.";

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

function listedTrace(trace: Trace) {
  return {
    trace_id: trace.trace_id,
    start_time: isoTime(trace.start_time),
    service_name: trace.service_name,
    name: trace.name,
    span_count: trace.span_count,
    error_count: trace.error_count,
    duration_ms: trace.duration_ms,
    ...(isDefined(trace.operation_span_id) ? { operation_span_id: trace.operation_span_id } : {}),
  };
}

function noSpansMessage(traceIds: string[]) {
  return `No spans stored for trace ${traceIds.join(" or ")}. list_traces returns the stored trace IDs.`;
}

function traceTotals(traceId: string, spans: Span[]) {
  return {
    trace_id: traceId,
    duration_ms: traceDuration(spans),
    span_count: spans.length,
    error_count: errorCount(spans),
  };
}

function changedSpan(row: SpanDiff) {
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

function changedSpans(before: Span[], after: Span[]) {
  const changed = diffSpans(before, after).filter((row) => hasChanged(row));
  const shown = changed.slice(0, MAX_COMPARISON_ROWS);
  return {
    changed_spans: shown.map((row) => changedSpan(row)),
    changed_spans_hidden: changed.length - shown.length,
  };
}

function operationChange(operation: OperationDiff) {
  return {
    name: operation.name,
    service: operation.serviceName,
    before_count: operation.beforeCount,
    after_count: operation.afterCount,
    before_self_ms: operation.beforeMs,
    after_self_ms: operation.afterMs,
  };
}

function operationChanges(before: Span[], after: Span[]) {
  const operations = diffOperations(before, after);
  const shown = operations.slice(0, MAX_COMPARISON_ROWS);
  return {
    operations: shown.map((operation) => operationChange(operation)),
    operations_hidden: operations.length - shown.length,
  };
}

function spanDetails(span: Span, content: SpanContent) {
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

const ListTracesInput = z.strictObject({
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
});

async function listTraces(
  connection: DuckDBConnection,
  { search, service, operation, errors_only, sort, limit }: z.infer<typeof ListTracesInput>,
) {
  if (isDefined(operation) && !isDefined(service)) {
    return toolError("operation needs service: an operation is a span name within one service.");
  }
  const traces = await readTraces(
    connection,
    {
      filters: {
        search,
        errorsOnly: errors_only,
        service: isDefined(service) ? { name: service, operation } : undefined,
      },
      sort: { column: sort, descending: true },
    },
    limit + 1,
  );
  if (traces.length === 0) {
    const storedCount = await readTraceCount(connection);
    return jsonResult({ traces: [], ...emptyPage(storedCount, "trace") });
  }
  return jsonResult({
    traces: traces.slice(0, limit).map((trace) => listedTrace(trace)),
    ...page(traces.length, limit, "trace"),
  });
}

const GetTraceInput = z.strictObject({
  trace_id: z.string().describe("Trace ID, as list_traces or list_logs returns it"),
});

async function getTrace(connection: DuckDBConnection, { trace_id }: z.infer<typeof GetTraceInput>) {
  const spans = await readSpans(connection, trace_id);
  if (spans.length === 0) {
    return toolError(noSpansMessage([trace_id]));
  }
  return textResult(traceOutline(trace_id, spans, MAX_OUTLINE_SPANS));
}

const CompareTracesInput = z.strictObject({
  before_trace_id: z.string().describe("The first trace, for example a fast one"),
  after_trace_id: z.string().describe("The second trace, for example a slow one"),
});

async function compareTraces(
  connection: DuckDBConnection,
  { before_trace_id, after_trace_id }: z.infer<typeof CompareTracesInput>,
) {
  const [before, after] = await Promise.all([
    readSpans(connection, before_trace_id),
    readSpans(connection, after_trace_id),
  ]);
  const [beforeRoot] = before;
  const [afterRoot] = after;
  if (!isDefined(beforeRoot) || !isDefined(afterRoot)) {
    const missing = [
      ...(isDefined(beforeRoot) ? [] : [before_trace_id]),
      ...(isDefined(afterRoot) ? [] : [after_trace_id]),
    ];
    return toolError(noSpansMessage(missing));
  }
  if (!sameRoot(beforeRoot, afterRoot)) {
    return toolError(DIFFERENT_ROOTS);
  }
  return jsonResult({
    before: traceTotals(before_trace_id, before),
    after: traceTotals(after_trace_id, after),
    ...changedSpans(before, after),
    ...operationChanges(before, after),
  });
}

const GetSpanInput = z.strictObject({
  trace_id: z.string().describe("ID of the span's trace"),
  span_id: z.string().describe("Span ID, as get_trace or list_logs returns it"),
});

async function getSpan(
  connection: DuckDBConnection,
  { trace_id, span_id }: z.infer<typeof GetSpanInput>,
) {
  const [spans, content] = await Promise.all([
    readSpans(connection, trace_id),
    readSpanContent(connection, trace_id, span_id),
  ]);
  const span = spans.find((candidate) => candidate.span_id === span_id);
  if (!isDefined(span) || !isDefined(content)) {
    return toolError(
      `No span ${span_id} stored in trace ${trace_id}. get_trace lists the span IDs of a trace.`,
    );
  }
  return jsonResult(spanDetails(span, content));
}

export function registerTraceTools(server: McpServer, connection: DuckDBConnection) {
  server.registerTool(
    "list_traces",
    {
      title: "List traces",
      description: "Lists traces that have their root span, newest or slowest first.",
      inputSchema: ListTracesInput,
      outputSchema: TraceList,
      annotations: READ_ONLY,
    },
    (input) => listTraces(connection, input),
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
      inputSchema: GetTraceInput,
      annotations: READ_ONLY,
    },
    (input) => getTrace(connection, input),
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
      inputSchema: CompareTracesInput,
      outputSchema: Comparison,
      annotations: READ_ONLY,
    },
    (input) => compareTraces(connection, input),
  );

  server.registerTool(
    "get_span",
    {
      title: "Get a span",
      description:
        "Shows a span's name, service, kind, duration, and status, " +
        "with its attributes, resource attributes, scope, events, and links.",
      inputSchema: GetSpanInput,
      outputSchema: SpanDetails,
      annotations: READ_ONLY,
    },
    (input) => getSpan(connection, input),
  );
}
