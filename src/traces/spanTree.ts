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
      const earliestFirst = (children.get(span.span_id) ?? []).toSorted(
        (a, b) => a.offset_ms - b.offset_ms,
      );
      let cursor = span.offset_ms;
      let covered = 0;
      for (const child of earliestFirst) {
        const from = Math.max(child.offset_ms, cursor);
        const to = Math.min(spanEnd(child), end);
        if (to > from) {
          covered += to - from;
          cursor = to;
        }
      }
      return [span.span_id, span.duration_ms - covered];
    }),
  );
}

export function descendantCount(spans: Span[], span: Span) {
  const after = spans.slice(spans.indexOf(span) + 1);
  const end = after.findIndex((other) => other.depth <= span.depth);
  return end === -1 ? after.length : end;
}

export function hiddenCounts(spans: Span[], folded: ReadonlySet<string>) {
  return new Map(
    spans
      .filter((span) => folded.has(span.span_id))
      .map((span) => [span.span_id, descendantCount(spans, span)]),
  );
}

export function shownSpans(spans: Span[], folded: ReadonlySet<string>) {
  const shown: Span[] = [];
  let hiddenBelowDepth: number | undefined;
  for (const span of spans) {
    if (isDefined(hiddenBelowDepth) && span.depth > hiddenBelowDepth) {
      continue;
    }
    hiddenBelowDepth = folded.has(span.span_id) ? span.depth : undefined;
    shown.push(span);
  }
  return shown;
}

export function ancestorIds(spans: Span[], spanId: string) {
  const byId = new Map(spans.map((span) => [span.span_id, span]));
  const ancestors: string[] = [];
  let span = byId.get(spanId);
  while (isDefined(span) && isDefined(span.parent_span_id)) {
    span = byId.get(span.parent_span_id);
    if (isDefined(span)) {
      ancestors.push(span.span_id);
    }
  }
  return ancestors;
}

export function unfoldTo(spans: Span[], folded: ReadonlySet<string>, spanId: string) {
  return folded.difference(new Set(ancestorIds(spans, spanId)));
}

function addCriticalPath(
  path: Set<string>,
  children: Map<string | null, Span[]>,
  span: Span,
  endLimit: number,
) {
  path.add(span.span_id);
  let cursor = Math.min(spanEnd(span), endLimit);
  const latestFirst = (children.get(span.span_id) ?? []).toSorted(
    (a, b) => spanEnd(b) - spanEnd(a),
  );
  for (const child of latestFirst) {
    if (child.offset_ms < cursor) {
      addCriticalPath(path, children, child, cursor);
      cursor = child.offset_ms;
    }
  }
}

export function criticalPath(spans: Span[]) {
  const children = Map.groupBy(spans, (span) => span.parent_span_id);
  const path = new Set<string>();
  const [root] = spans;
  if (isDefined(root)) {
    addCriticalPath(path, children, root, spanEnd(root));
  }
  return path;
}
