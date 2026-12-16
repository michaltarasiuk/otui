import { isDefined } from "#utils/isDefined.ts";

import type { Span } from "./span.ts";

function spanEnd(span: Span) {
  return span.offset_ms + span.duration_ms;
}

export function traceDuration(spans: Span[]) {
  return spans.reduce((end, span) => Math.max(end, spanEnd(span)), 0);
}

export function errorCount(spans: Span[]) {
  return spans.filter((span) => span.is_error).length;
}

export function selfTimes(spans: Span[]) {
  const children = Map.groupBy(spans, (span) => span.parent_span_id);
  return new Map(
    spans.map((span) => {
      const end = spanEnd(span);
      const childrenByStart = (children.get(span.span_id) ?? []).toSorted(
        (a, b) => a.offset_ms - b.offset_ms,
      );
      let coveredUntil = span.offset_ms;
      let coveredMs = 0;
      for (const child of childrenByStart) {
        const from = Math.max(child.offset_ms, coveredUntil);
        const to = Math.min(spanEnd(child), end);
        if (to > from) {
          coveredMs += to - from;
          coveredUntil = to;
        }
      }
      return [span.span_id, span.duration_ms - coveredMs];
    }),
  );
}

export function descendantCount(spans: Span[], span: Span) {
  const laterSpans = spans.slice(spans.indexOf(span) + 1);
  const endIndex = laterSpans.findIndex((other) => other.depth <= span.depth);
  return endIndex === -1 ? laterSpans.length : endIndex;
}

export function hiddenCounts(spans: Span[], foldedSpanIds: ReadonlySet<string>) {
  return new Map(
    spans
      .filter((span) => foldedSpanIds.has(span.span_id))
      .map((span) => [span.span_id, descendantCount(spans, span)]),
  );
}

export function shownSpans(spans: Span[], foldedSpanIds: ReadonlySet<string>) {
  const shown: Span[] = [];
  let hiddenBelowDepth: number | undefined;
  for (const span of spans) {
    if (isDefined(hiddenBelowDepth) && span.depth > hiddenBelowDepth) {
      continue;
    }
    hiddenBelowDepth = foldedSpanIds.has(span.span_id) ? span.depth : undefined;
    shown.push(span);
  }
  return shown;
}

export function ancestorIds(spans: Span[], spanId: string) {
  const spansById = new Map(spans.map((span) => [span.span_id, span]));
  const ids: string[] = [];
  let span = spansById.get(spanId);
  while (isDefined(span) && isDefined(span.parent_span_id)) {
    span = spansById.get(span.parent_span_id);
    if (isDefined(span)) {
      ids.push(span.span_id);
    }
  }
  return ids;
}

export function unfoldTo(spans: Span[], foldedSpanIds: ReadonlySet<string>, spanId: string) {
  return foldedSpanIds.difference(new Set(ancestorIds(spans, spanId)));
}

function addCriticalPath(
  criticalPathSpanIds: Set<string>,
  children: Map<string | null, Span[]>,
  span: Span,
  endLimit: number,
) {
  criticalPathSpanIds.add(span.span_id);
  let end = Math.min(spanEnd(span), endLimit);
  const childrenByEnd = (children.get(span.span_id) ?? []).toSorted(
    (a, b) => spanEnd(b) - spanEnd(a),
  );
  for (const child of childrenByEnd) {
    if (child.offset_ms < end) {
      addCriticalPath(criticalPathSpanIds, children, child, end);
      end = child.offset_ms;
    }
  }
}

export function criticalPath(spans: Span[]) {
  const children = Map.groupBy(spans, (span) => span.parent_span_id);
  const criticalPathSpanIds = new Set<string>();
  const [root] = spans;
  if (isDefined(root)) {
    addCriticalPath(criticalPathSpanIds, children, root, spanEnd(root));
  }
  return criticalPathSpanIds;
}
