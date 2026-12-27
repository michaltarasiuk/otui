import { formatDuration, formatSignedDuration } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";
import { collapseWhitespace } from "#utils/text.ts";

import type { Span } from "./span.ts";
import { ancestorIds, criticalPath, errorCount, traceDuration } from "./spanTree.ts";

function spanLine(span: Span, critical: boolean) {
  return [
    `${critical ? "*" : " "} ${"  ".repeat(span.depth)}${span.name}`,
    `[${span.service_name ?? "unknown"}, ${span.kind}]`,
    formatDuration(span.duration_ms),
    `at ${formatSignedDuration(span.offset_ms)}`,
    span.span_id,
    ...(span.is_error
      ? [
          `ERROR${isDefined(span.status_message) ? `: ${collapseWhitespace(span.status_message)}` : ""}`,
        ]
      : []),
  ].join(" ");
}

function keptSpans(spans: Span[], criticalIds: ReadonlySet<string>, maxSpans: number) {
  if (spans.length <= maxSpans) {
    return spans;
  }
  const keptIds = new Set(criticalIds);
  for (const span of spans) {
    if (span.is_error) {
      keptIds.add(span.span_id);
      for (const id of ancestorIds(spans, span.span_id)) {
        keptIds.add(id);
      }
    }
  }
  return spans.filter((span) => keptIds.has(span.span_id));
}

export function traceOutline(traceId: string, spans: Span[], maxSpans: number) {
  const criticalIds = criticalPath(spans);
  const shown = keptSpans(spans, criticalIds, maxSpans);
  const hasRoot = spans.some((span) => !isDefined(span.parent_span_id));

  const lines = [
    `trace ${traceId}: ${spans.length} spans, ${formatDuration(traceDuration(spans))}, ` +
      `${errorCount(spans)} with errors`,
    ...(hasRoot
      ? []
      : ["The root span hasn't arrived, so spans whose parent is missing start the tree."]),
    "* marks the critical path. Each line: name [service, kind] duration at +offset span_id",
    ...shown.map((span) => spanLine(span, criticalIds.has(span.span_id))),
  ];
  const hiddenCount = spans.length - shown.length;
  if (hiddenCount > 0) {
    lines.push(`${hiddenCount} spans off the critical path and without errors are left out`);
  }
  return lines.join("\n");
}
