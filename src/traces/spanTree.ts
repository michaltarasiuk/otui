import { isDefined } from "#utils/isDefined.ts";
import { takeWhile } from "#utils/list.ts";

import type { Span } from "./span.ts";

function getSpanEnd(span: Span) {
  return span.offset_ms + span.duration_ms;
}

export function getTraceDuration(spans: Span[]) {
  return spans.reduce((acc, span) => Math.max(acc, getSpanEnd(span)), 0);
}

export function getErrorCount(spans: Span[]) {
  return spans.filter((span) => span.is_error).length;
}

export function getSelfTimes(spans: Span[]) {
  const childrenByParentId = Map.groupBy(spans, (span) => span.parent_span_id);
  return new Map(
    spans.map((span) => {
      const end = getSpanEnd(span);
      const childrenByStart = (childrenByParentId.get(span.span_id) ?? []).toSorted(
        (a, b) => a.offset_ms - b.offset_ms,
      );
      let lastEnd = span.offset_ms;
      let childrenMs = 0;
      for (const child of childrenByStart) {
        const from = Math.max(child.offset_ms, lastEnd);
        const to = Math.min(getSpanEnd(child), end);
        if (to > from) {
          childrenMs += to - from;
          lastEnd = to;
        }
      }
      return [span.span_id, span.duration_ms - childrenMs];
    }),
  );
}

export function getNestedCount(spans: Span[], span: Span) {
  const laterSpans = spans.slice(spans.indexOf(span) + 1);
  return takeWhile(laterSpans, (other) => other.depth > span.depth).length;
}

export function getHiddenCounts(spans: Span[], foldedSpanIds: ReadonlySet<string>) {
  return new Map(
    spans
      .filter((span) => foldedSpanIds.has(span.span_id))
      .map((span) => [span.span_id, getNestedCount(spans, span)]),
  );
}

export function getVisibleSpans(spans: Span[], foldedSpanIds: ReadonlySet<string>) {
  const visibleSpans: Span[] = [];
  let foldedDepth: number | undefined;
  for (const span of spans) {
    if (isDefined(foldedDepth) && span.depth > foldedDepth) {
      continue;
    }
    foldedDepth = foldedSpanIds.has(span.span_id) ? span.depth : undefined;
    visibleSpans.push(span);
  }
  return visibleSpans;
}

export function getParentIds(spans: Span[], spanId: string) {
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

export function unfoldParents(spans: Span[], foldedSpanIds: ReadonlySet<string>, spanId: string) {
  return foldedSpanIds.difference(new Set(getParentIds(spans, spanId)));
}

function addCriticalPath(
  criticalSpanIds: Set<string>,
  childrenByParentId: Map<string | null, Span[]>,
  span: Span,
  maxEnd: number,
) {
  criticalSpanIds.add(span.span_id);
  let end = Math.min(getSpanEnd(span), maxEnd);
  const childrenByEnd = (childrenByParentId.get(span.span_id) ?? []).toSorted(
    (a, b) => getSpanEnd(b) - getSpanEnd(a),
  );
  for (const child of childrenByEnd) {
    if (child.offset_ms < end) {
      addCriticalPath(criticalSpanIds, childrenByParentId, child, end);
      end = child.offset_ms;
    }
  }
}

export function getCriticalSpanIds(spans: Span[]) {
  const childrenByParentId = Map.groupBy(spans, (span) => span.parent_span_id);
  const criticalSpanIds = new Set<string>();
  const [root] = spans;
  if (isDefined(root)) {
    addCriticalPath(criticalSpanIds, childrenByParentId, root, getSpanEnd(root));
  }
  return criticalSpanIds;
}
