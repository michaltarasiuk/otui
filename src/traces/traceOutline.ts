import { formatDuration, formatSignedDuration } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";
import { toOneLine } from "#utils/text.ts";

import type { Span } from "./span.ts";
import { getParentIds, getCriticalSpanIds, getErrorCount, getTraceDuration } from "./spanTree.ts";

function formatSpanLine(span: Span, isCritical: boolean) {
  return [
    `${isCritical ? "*" : " "} ${"  ".repeat(span.depth)}${span.name}`,
    `[${span.service_name ?? "unknown"}, ${span.kind}]`,
    formatDuration(span.duration_ms),
    `at ${formatSignedDuration(span.offset_ms)}`,
    span.span_id,
    ...(span.is_error
      ? [`ERROR${isDefined(span.status_message) ? `: ${toOneLine(span.status_message)}` : ""}`]
      : []),
  ].join(" ");
}

function filterSpans(spans: Span[], criticalSpanIds: ReadonlySet<string>, maxSpans: number) {
  if (spans.length <= maxSpans) {
    return spans;
  }
  const visibleIds = new Set(criticalSpanIds);
  for (const span of spans) {
    if (span.is_error) {
      visibleIds.add(span.span_id);
      for (const id of getParentIds(spans, span.span_id)) {
        visibleIds.add(id);
      }
    }
  }
  return spans.filter((span) => visibleIds.has(span.span_id));
}

export function formatTraceOutline(traceId: string, spans: Span[], maxSpans: number) {
  const criticalSpanIds = getCriticalSpanIds(spans);
  const visibleSpans = filterSpans(spans, criticalSpanIds, maxSpans);
  const hasRoot = spans.some((span) => !isDefined(span.parent_span_id));

  const lines = [
    `trace ${traceId}: ${spans.length} spans, ${formatDuration(getTraceDuration(spans))}, ` +
      `${getErrorCount(spans)} with errors`,
    ...(hasRoot
      ? []
      : ["The root span hasn't arrived, so spans whose parent is missing start the tree."]),
    "* marks the critical path. Each line: name [service, kind] duration at +offset span_id",
    ...visibleSpans.map((span) => formatSpanLine(span, criticalSpanIds.has(span.span_id))),
  ];
  const hiddenCount = spans.length - visibleSpans.length;
  if (hiddenCount > 0) {
    lines.push(`${hiddenCount} spans off the critical path and without errors are left out`);
  }
  return lines.join("\n");
}
