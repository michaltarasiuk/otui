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

function textContent(text: string) {
  return { type: "text" as const, text };
}

export function textResult(text: string) {
  return { content: [textContent(text)] };
}

export function errorResult(text: string) {
  return { content: [textContent(text)], isError: true };
}

export function jsonResult<T extends Record<string, unknown>>(value: T) {
  return { content: [textContent(JSON.stringify(value, null, 1))], structuredContent: value };
}

export const AttributeObject = z.record(z.string(), z.string().nullable());

export const Page = z.object({
  more: z.boolean().describe("True if more results match than the limit"),
  hint: z.string().optional().describe("What to do next, if anything"),
});

function moreHint(item: string, limit: number) {
  const shown = `More ${item}s match than the ${limit} shown.`;
  return limit < MAX_LIMIT
    ? `${shown} Narrow the search, or raise limit up to ${MAX_LIMIT}.`
    : `${shown} Narrow the search.`;
}

export function listPage<T>(rows: T[], limit: number, item: string) {
  const more = rows.length > limit;
  return { rows: rows.slice(0, limit), more, ...(more ? { hint: moreHint(item, limit) } : {}) };
}

export function emptyPage(item: string, totalCount: number) {
  const hint =
    totalCount === 0
      ? `otui has received no ${item}s yet.`
      : `None match, of the ${formatCount(totalCount, item)} otui stores. ` +
        "Loosen the search or filters.";
  return { rows: [], more: false, hint };
}

export function shortText(text: string | null) {
  return isDefined(text) ? truncate(text, MAX_TEXT_LENGTH) : null;
}

export function attributeObject(attributes: Attributes) {
  return Object.fromEntries(attributes.map(({ key, value }) => [key, shortText(value)]));
}

export function isoTime(timeMs: number | null) {
  return isDefined(timeMs) ? new Date(timeMs).toISOString() : null;
}
