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

function getChildren(children: Map<string | null, Span[]>, parent: Span | undefined) {
  return isDefined(parent) ? (children.get(parent.span_id) ?? []) : [];
}

function getSpansByDiffId(siblings: Span[], parentId: string) {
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

interface DiffSide {
  selfTimes: Map<string, number>;
  children: Map<string | null, Span[]>;
}

function createDiffSide(spans: Span[]): DiffSide {
  return { selfTimes: getSelfTimes(spans), children: groupByParent(spans) };
}

function pairSpans(beforeById: Map<string, Span>, afterById: Map<string, Span>) {
  const pairs = new Map<string, SpanPair>();
  for (const [id, after] of afterById) {
    const before = beforeById.get(id);
    pairs.set(
      id,
      isDefined(before) ? { change: "changed", before, after } : { change: "added", before, after },
    );
  }
  for (const [id, before] of beforeById) {
    if (!afterById.has(id)) {
      pairs.set(id, { change: "removed", before, after: undefined });
    }
  }
  return pairs;
}

interface Siblings {
  before: DiffSide;
  after: DiffSide;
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
}: Siblings): SpanDiff[] {
  const pairs = pairSpans(
    getSpansByDiffId(beforeSpans, parentId),
    getSpansByDiffId(afterSpans, parentId),
  );
  const siblings = [...pairs].map(([id, pair]) => {
    const span = pair.change === "removed" ? pair.before : pair.after;
    const row: SpanDiff = {
      ...pair,
      id,
      depth,
      serviceName: span.service_name,
      name: span.name,
      beforeSelfMs: getSelfTime(before.selfTimes, pair.before),
      afterSelfMs: getSelfTime(after.selfTimes, pair.after),
    };
    return { row, offsetMs: span.offset_ms };
  });
  return siblings
    .toSorted((a, b) => a.offsetMs - b.offsetMs)
    .flatMap(({ row }) => [
      row,
      ...diffSiblings({
        before,
        after,
        beforeSpans: getChildren(before.children, row.before),
        afterSpans: getChildren(after.children, row.after),
        parentId: row.id,
        depth: depth + 1,
      }),
    ]);
}

export function diffSpans(before: Span[], after: Span[]) {
  return diffSiblings({
    before: createDiffSide(before),
    after: createDiffSide(after),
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

export function hasChanged(row: SpanDiff) {
  const maxSelfMs = Math.max(row.beforeSelfMs, row.afterSelfMs);
  return isAddedOrRemoved(row) || Math.abs(getSelfDelta(row)) > maxSelfMs * CHANGE_RATIO;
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
