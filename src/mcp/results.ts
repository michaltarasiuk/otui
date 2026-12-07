import type { CallToolResult } from "@modelcontextprotocol/server";
import { z } from "zod";

import type { Attributes } from "#telemetry/attributes.ts";
import { isDefined } from "#utils/is-defined.ts";
import { formatCount } from "#utils/number.ts";
import { truncate } from "#utils/text.ts";

const MAX_LIMIT = 200;
const MAX_TEXT_LENGTH = 1000;

export const READ_ONLY = { readOnlyHint: true, openWorldHint: false } as const;

export const Search = z
  .string()
  .default("")
  .describe(
    "Plain words match names, services, and IDs. " +
      "key=value, key!=value, and key>number (also >=, <, <=) match span, log, metric, " +
      "or resource attributes. " +
      "For traces, duration>500ms compares span durations.",
  );

export const Limit = z
  .number()
  .int()
  .min(1)
  .max(MAX_LIMIT)
  .default(20)
  .describe("Maximum number of results");

export const AttributeObject = z.record(z.string(), z.string().nullable());

export const Page = z.object({
  more: z.boolean().describe("True if more results match than the limit"),
  hint: z.string().optional().describe("What to do next, if anything"),
});

export function textResult(text: string): CallToolResult {
  return { content: [{ type: "text", text }] };
}

export function jsonResult(value: Record<string, unknown>): CallToolResult {
  return {
    content: [{ type: "text", text: JSON.stringify(value, null, 1) }],
    structuredContent: value,
  };
}

export function toolError(message: string): CallToolResult {
  return { isError: true, content: [{ type: "text", text: message }] };
}

export function page(rowCount: number, limit: number, item: string) {
  if (rowCount <= limit) {
    return { more: false };
  }
  if (limit < MAX_LIMIT) {
    return {
      more: true,
      hint: `More ${item}s match than the ${limit} shown. Narrow the search, or raise limit up to ${MAX_LIMIT}.`,
    };
  }
  return { more: true, hint: `More ${item}s match than the ${limit} shown. Narrow the search.` };
}

export function emptyPage(storedCount: number, item: string) {
  if (storedCount === 0) {
    return { more: false, hint: `otui has received no ${item}s yet.` };
  }
  return {
    more: false,
    hint: `None match, of the ${formatCount(storedCount, item)} otui stores. Loosen the search or filters.`,
  };
}

export function truncateText(text: string | null) {
  return isDefined(text) ? truncate(text, MAX_TEXT_LENGTH) : null;
}

export function attributeObject(attributes: Attributes) {
  return Object.fromEntries(attributes.map(({ key, value }) => [key, truncateText(value)]));
}

export function isoTime(ms: number | null) {
  return isDefined(ms) ? new Date(ms).toISOString() : null;
}
