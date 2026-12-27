import { expect, test } from "bun:test";

import type { Span } from "./span.ts";
import { formatTraceOutline } from "./traceOutline.ts";

const SPAN: Span = {
  span_id: "span-a",
  parent_span_id: null,
  depth: 0,
  service_name: "service-a",
  name: "operation-a",
  kind: "server",
  is_error: true,
  status_message: "error-a\n  at line-a\r\n  at line-b",
  start_time: 0,
  offset_ms: 0,
  duration_ms: 10,
};

test("keeps a span's status message on the span's line", () => {
  const lines = formatTraceOutline("trace-a", [SPAN], 200).split("\n");

  expect(lines).toHaveLength(3);
  expect(lines[2]).toEndWith("span-a ERROR: error-a at line-a at line-b");
});
