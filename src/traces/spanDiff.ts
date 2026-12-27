import { isDefined } from "#utils/isDefined.ts";

import type { Span } from "./span.ts";
import { getSelfTimes } from "./spanTree.ts";

const CHANGE_RATIO = 0.1;

type SpanPair =
  | { change: "added"; before: undefined; after: Span }
  | { change: "removed"; before: Span; after: undefined }
  | { change: "changed"; before: Span; after: Span };

export type SpanDiff = SpanPair & {
  id: string;
  depth: number;
  serviceName: string | null;
  name: string;
  beforeSelfMs: number;
  afterSelfMs: number;
};

export interface OperationDiff {
  id: string;
  serviceName: string | null;
  name: string;
  beforeCount: number;
  afterCount: number;
  beforeSelfMs: number;
  afterSelfMs: number;
}

function getOperationKey(span: Span) {
  return JSON.stringify([span.service_name, span.name]);
}

function isRoot(span: Span) {
  return span.depth === 0;
}

function groupByParent(spans: Span[]) {
  return Map.groupBy(
    spans.filter((span) => !isRoot(span)),
    (span) => span.parent_span_id,
  );
}

function getChildren(childrenByParentId: Map<string | null, Span[]>, parent: Span | undefined) {
  return isDefined(parent) ? (childrenByParentId.get(parent.span_id) ?? []) : [];
}

function getSpansByPath(siblings: Span[], parentId: string) {
  const countsByKey = new Map<string, number>();
  return new Map(
    siblings.map((span) => {
      const key = getOperationKey(span);
      const count = countsByKey.get(key) ?? 0;
      countsByKey.set(key, count + 1);
      return [`${parentId}/${key}#${count}`, span];
    }),
  );
}

function getSelfTime(times: Map<string, number>, span: Span | undefined) {
  return isDefined(span) ? (times.get(span.span_id) ?? 0) : 0;
}

interface SpanTree {
  selfTimes: Map<string, number>;
  childrenByParentId: Map<string | null, Span[]>;
}

function createSpanTree(spans: Span[]): SpanTree {
  return { selfTimes: getSelfTimes(spans), childrenByParentId: groupByParent(spans) };
}

function pairSpans(beforeByPath: Map<string, Span>, afterByPath: Map<string, Span>) {
  const pairs = new Map<string, SpanPair>();
  for (const [id, after] of afterByPath) {
    const before = beforeByPath.get(id);
    pairs.set(
      id,
      isDefined(before) ? { change: "changed", before, after } : { change: "added", before, after },
    );
  }
  for (const [id, before] of beforeByPath) {
    if (!afterByPath.has(id)) {
      pairs.set(id, { change: "removed", before, after: undefined });
    }
  }
  return pairs;
}

interface DiffOptions {
  before: SpanTree;
  after: SpanTree;
  beforeSpans: Span[];
  afterSpans: Span[];
  parentId: string;
  depth: number;
}

function diffSiblings({
  before,
  after,
  beforeSpans,
  afterSpans,
  parentId,
  depth,
}: DiffOptions): SpanDiff[] {
  const pairs = pairSpans(
    getSpansByPath(beforeSpans, parentId),
    getSpansByPath(afterSpans, parentId),
  );
  const siblings = [...pairs].map(([id, pair]) => {
    const span = pair.change === "removed" ? pair.before : pair.after;
    const diff: SpanDiff = {
      ...pair,
      id,
      depth,
      serviceName: span.service_name,
      name: span.name,
      beforeSelfMs: getSelfTime(before.selfTimes, pair.before),
      afterSelfMs: getSelfTime(after.selfTimes, pair.after),
    };
    return { diff, offsetMs: span.offset_ms };
  });
  return siblings
    .toSorted((a, b) => a.offsetMs - b.offsetMs)
    .flatMap(({ diff }) => [
      diff,
      ...diffSiblings({
        before,
        after,
        beforeSpans: getChildren(before.childrenByParentId, diff.before),
        afterSpans: getChildren(after.childrenByParentId, diff.after),
        parentId: diff.id,
        depth: depth + 1,
      }),
    ]);
}

export function diffSpans(before: Span[], after: Span[]) {
  return diffSiblings({
    before: createSpanTree(before),
    after: createSpanTree(after),
    beforeSpans: before.filter((span) => isRoot(span)),
    afterSpans: after.filter((span) => isRoot(span)),
    parentId: "",
    depth: 0,
  });
}

export function getSelfDelta({ beforeSelfMs, afterSelfMs }: SpanDiff | OperationDiff) {
  return afterSelfMs - beforeSelfMs;
}

export function isAddedOrRemoved({ change }: SpanDiff) {
  return change !== "changed";
}

export function hasChanged(diff: SpanDiff) {
  const maxSelfMs = Math.max(diff.beforeSelfMs, diff.afterSelfMs);
  return isAddedOrRemoved(diff) || Math.abs(getSelfDelta(diff)) > maxSelfMs * CHANGE_RATIO;
}

function addOperationSpan(
  operations: Map<string, OperationDiff>,
  span: Span,
  side: "before" | "after",
  selfMs: number,
) {
  const id = getOperationKey(span);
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
  const beforeSelfTimes = getSelfTimes(before);
  const afterSelfTimes = getSelfTimes(after);
  const operations = new Map<string, OperationDiff>();
  for (const span of before) {
    addOperationSpan(operations, span, "before", getSelfTime(beforeSelfTimes, span));
  }
  for (const span of after) {
    addOperationSpan(operations, span, "after", getSelfTime(afterSelfTimes, span));
  }
  return [...operations.values()].sort(
    (a, b) => Math.abs(getSelfDelta(b)) - Math.abs(getSelfDelta(a)),
  );
}
