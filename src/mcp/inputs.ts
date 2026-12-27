import { z } from "zod";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 200;

export const Limit = z
  .int()
  .min(1)
  .max(MAX_LIMIT)
  .default(DEFAULT_LIMIT)
  .describe("Maximum number of results. If this many come back, there may be more.");

export const Search = z
  .string()
  .default("")
  .describe(
    "Plain words match names, services, and IDs. " +
      "key=value, key!=value, and key>number (also >=, <, <=) match span, log, metric, " +
      "or resource attributes. " +
      "For traces, duration>500ms compares span durations.",
  );
