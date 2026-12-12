import { isDefined } from "#utils/isDefined.ts";
import { collapseWhitespace, indent } from "#utils/text.ts";
import { formatDuration, formatOffset } from "#utils/time.ts";

import type { Span } from "./span.ts";
import { ancestorIds, criticalPath, errorCount, traceDuration } from "./spanTree.ts";

function spanLine(span: Span, onCriticalPath: boolean) {
  return [
    `${onCriticalPath ? "*" : " "} ${indent(span.depth)}${span.name}`,
    `[${span.service_name ?? "unknown"}, ${span.kind}]`,
    formatDuration(span.duration_ms),
    `at ${formatOffset(span.offset_ms)}`,
    span.span_id,
    ...(span.is_error
      ? [
          `ERROR${isDefined(span.status_message) ? `: ${collapseWhitespace(span.status_message)}` : ""}`,
        ]
      : []),
  ].join(" ");
}

function keptSpans(spans: Span[], path: ReadonlySet<string>, maxSpans: number) {
  if (spans.length <= maxSpans) {
    return spans;
  }
  const kept = new Set(path);
  for (const span of spans) {
    if (span.is_error) {
      kept.add(span.span_id);
      for (const id of ancestorIds(spans, span.span_id)) {
        kept.add(id);
      }
    }
  }
  return spans.filter((span) => kept.has(span.span_id));
}

export function traceOutline(traceId: string, spans: Span[], maxSpans: number) {
  const path = criticalPath(spans);
  const shown = keptSpans(spans, path, maxSpans);
  const hasRoot = spans.some((span) => !isDefined(span.parent_span_id));

  const lines = [
    `trace ${traceId}: ${spans.length} spans, ${formatDuration(traceDuration(spans))}, ` +
      `${errorCount(spans)} with errors`,
    ...(hasRoot
      ? []
      : ["The root span hasn't arrived, so spans whose parent is missing start the tree."]),
    "* marks the critical path. Each line: name [service, kind] duration at +offset span_id",
    ...shown.map((span) => spanLine(span, path.has(span.span_id))),
  ];
  const hidden = spans.length - shown.length;
  if (hidden > 0) {
    lines.push(`${hidden} spans off the critical path and without errors are left out`);
  }
  return lines.join("\n");
}
