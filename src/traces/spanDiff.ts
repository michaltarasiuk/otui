import { isDefined } from "#utils/isDefined.ts";

import type { Span } from "./span.ts";
import { selfTimes } from "./spanTree.ts";

const CHANGE_RATIO = 0.1;

export interface SpanDiff {
  id: string;
  depth: number;
  serviceName: string | null;
  name: string;
  before?: Span;
  after?: Span;
  beforeSelfMs: number;
  afterSelfMs: number;
}

export interface OperationDiff {
  id: string;
  serviceName: string | null;
  name: string;
  beforeCount: number;
  afterCount: number;
  beforeSelfMs: number;
  afterSelfMs: number;
}

function operationKey(span: Span) {
  return JSON.stringify([span.service_name, span.name]);
}

function isRoot(span: Span) {
  return span.depth === 0;
}

function childrenById(spans: Span[]) {
  return Map.groupBy(
    spans.filter((span) => !isRoot(span)),
    (span) => span.parent_span_id,
  );
}

function childrenOf(children: Map<string | null, Span[]>, parent: Span | undefined) {
  return isDefined(parent) ? (children.get(parent.span_id) ?? []) : [];
}

function spansByDiffId(siblings: Span[], parentId: string) {
  const countsByKey = new Map<string, number>();
  return new Map(
    siblings.map((span) => {
      const key = operationKey(span);
      const ordinal = countsByKey.get(key) ?? 0;
      countsByKey.set(key, ordinal + 1);
      return [`${parentId}/${key}#${ordinal}`, span];
    }),
  );
}

function selfTime(times: Map<string, number>, span: Span | undefined) {
  return isDefined(span) ? (times.get(span.span_id) ?? 0) : 0;
}

interface DiffSide {
  selfTimes: Map<string, number>;
  children: Map<string | null, Span[]>;
}

function diffSide(spans: Span[]): DiffSide {
  return { selfTimes: selfTimes(spans), children: childrenById(spans) };
}

function diffSiblings(
  before: DiffSide,
  after: DiffSide,
  beforeSpans: Span[],
  afterSpans: Span[],
  parentId: string,
  depth: number,
): SpanDiff[] {
  const beforeById = spansByDiffId(beforeSpans, parentId);
  const afterById = spansByDiffId(afterSpans, parentId);
  const siblings = [...new Set([...afterById.keys(), ...beforeById.keys()])].map((id) => {
    const beforeSpan = beforeById.get(id);
    const afterSpan = afterById.get(id);
    const { service_name: serviceName, name, offset_ms: offsetMs } = (afterSpan ?? beforeSpan)!;
    const row: SpanDiff = {
      id,
      depth,
      serviceName,
      name,
      before: beforeSpan,
      after: afterSpan,
      beforeSelfMs: selfTime(before.selfTimes, beforeSpan),
      afterSelfMs: selfTime(after.selfTimes, afterSpan),
    };
    return { row, offsetMs };
  });
  return siblings
    .toSorted((a, b) => a.offsetMs - b.offsetMs)
    .flatMap(({ row }) => [
      row,
      ...diffSiblings(
        before,
        after,
        childrenOf(before.children, row.before),
        childrenOf(after.children, row.after),
        row.id,
        depth + 1,
      ),
    ]);
}

export function diffSpans(before: Span[], after: Span[]) {
  return diffSiblings(
    diffSide(before),
    diffSide(after),
    before.filter((span) => isRoot(span)),
    after.filter((span) => isRoot(span)),
    "",
    0,
  );
}

export function selfDelta({ beforeSelfMs, afterSelfMs }: SpanDiff | OperationDiff) {
  return afterSelfMs - beforeSelfMs;
}

export function spanChange({ before, after }: SpanDiff) {
  if (!isDefined(before)) {
    return "added";
  }
  if (!isDefined(after)) {
    return "removed";
  }
  return "changed";
}

export function isAddedOrRemoved({ before, after }: SpanDiff) {
  return !isDefined(before) || !isDefined(after);
}

export function hasChanged(row: SpanDiff) {
  const longerSelfMs = Math.max(row.beforeSelfMs, row.afterSelfMs);
  return isAddedOrRemoved(row) || Math.abs(selfDelta(row)) > longerSelfMs * CHANGE_RATIO;
}

function addOperationSpan(
  operations: Map<string, OperationDiff>,
  span: Span,
  side: "before" | "after",
  selfMs: number,
) {
  const id = operationKey(span);
  const operation = operations.get(id) ?? {
    id,
    serviceName: span.service_name,
    name: span.name,
    beforeCount: 0,
    afterCount: 0,
    beforeSelfMs: 0,
    afterSelfMs: 0,
  };
  operation[`${side}Count`]++;
  operation[`${side}SelfMs`] += selfMs;
  operations.set(id, operation);
}

export function diffOperations(before: Span[], after: Span[]) {
  const beforeSelfTimes = selfTimes(before);
  const afterSelfTimes = selfTimes(after);
  const operations = new Map<string, OperationDiff>();
  for (const span of before) {
    addOperationSpan(operations, span, "before", selfTime(beforeSelfTimes, span));
  }
  for (const span of after) {
    addOperationSpan(operations, span, "after", selfTime(afterSelfTimes, span));
  }
  return [...operations.values()].sort((a, b) => Math.abs(selfDelta(b)) - Math.abs(selfDelta(a)));
}
