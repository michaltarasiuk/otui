import { z } from "zod";

import type { Attributes } from "#telemetry/attributes.ts";
import { isDefined } from "#utils/is-defined.ts";

const MAX_LIMIT = 200;

export const READ_ONLY = { readOnlyHint: true, openWorldHint: false } as const;

export const Search = z
  .string()
  .default("")
  .describe(
    "Words match names, services, and IDs. " +
      "key=value, key!=value, and key>number (also >=, <, <=) match span, log, metric, " +
      "or resource attributes. " +
      "On traces, duration>500ms compares span durations.",
  );

export const Limit = z
  .number()
  .int()
  .min(1)
  .max(MAX_LIMIT)
  .default(20)
  .describe("How many to return at most");

function textContent(text: string) {
  return { type: "text" as const, text };
}

export function textResult(text: string) {
  return { content: [textContent(text)] };
}

export function errorResult(text: string) {
  return { content: [textContent(text)], isError: true };
}

export function jsonResult(value: unknown) {
  return textResult(JSON.stringify(value, null, 1));
}

export function listResult(rows: unknown[], limit: number, noun: string) {
  const shown = jsonResult(rows.slice(0, limit));
  if (rows.length <= limit) {
    return shown;
  }
  const note =
    `More ${noun} match than the ${limit} shown. ` +
    `Narrow the search, or raise limit up to ${MAX_LIMIT}.`;
  return { content: [...shown.content, textContent(note)] };
}

export function attributeObject(attributes: Attributes) {
  return Object.fromEntries(attributes.map(({ key, value }) => [key, value]));
}

export function isoTime(timeMs: number | null) {
  return isDefined(timeMs) ? new Date(timeMs).toISOString() : null;
}
