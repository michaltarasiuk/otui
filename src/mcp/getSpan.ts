import type { DuckDBConnection } from "@duckdb/node-api";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { readSpanContent, readSpans } from "#traces/traceData.ts";
import { isDefined } from "#utils/isDefined.ts";

import { AttributeObject, toAttributeObject } from "./attributes.ts";
import { READ_ONLY, createJsonResult } from "./tool.ts";

const Input = z.strictObject({
  trace_id: z.string().describe("ID of the span's trace"),
  span_id: z.string().describe("Span ID, as get_trace or list_logs returns it"),
});

const Output = z.object({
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

export function registerGetSpanTool(server: McpServer, connection: DuckDBConnection) {
  server.registerTool(
    "get_span",
    {
      title: "Get a span",
      description:
        "Get a span with its attributes, resource attributes, scope, events, and links. " +
        "To see the whole trace, use get_trace.",
      inputSchema: Input,
      outputSchema: Output,
      annotations: READ_ONLY,
    },
    async ({ trace_id, span_id }) => {
      const [spans, content] = await Promise.all([
        readSpans(connection, trace_id),
        readSpanContent(connection, { traceId: trace_id, spanId: span_id }),
      ]);
      const span = spans.find((item) => item.span_id === span_id);

      if (!isDefined(span) || !isDefined(content)) {
        throw new Error(
          `No span ${span_id} stored in trace ${trace_id}. ` +
            "get_trace lists the span IDs of a trace.",
        );
      }

      return createJsonResult({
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
          attributes: toAttributeObject(content.scope_attributes),
        },
        attributes: toAttributeObject(content.attributes),
        resource: toAttributeObject(content.resource_attributes),
        events: content.events.map((event) => ({
          name: event.name,
          offset_ms: event.offset_ms,
          attributes: toAttributeObject(event.attributes),
        })),
        links: content.links.map((link) => ({
          trace_id: link.trace_id,
          span_id: link.span_id,
          stored: link.is_trace_stored,
          attributes: toAttributeObject(link.attributes),
        })),
      });
    },
  );
}
