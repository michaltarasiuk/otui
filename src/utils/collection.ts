import { clamp } from "./number.ts";

export type Step = 1 | -1;

export function findIndex<T>(items: readonly T[], isMatch: (item: T) => boolean) {
  const index = items.findIndex((item) => isMatch(item));
  return index === -1 ? undefined : index;
}

export function clampIndex(items: readonly unknown[], index: number) {
  return items.length === 0 ? undefined : clamp(index, 0, items.length - 1);
}

export function around<T>(items: readonly T[], item: T, step: Step) {
  const ordered = step === 1 ? items : items.toReversed();
  const index = ordered.indexOf(item);
  return [...ordered.slice(index + 1), ...ordered.slice(0, index + 1)];
}

export function cycle<T>(items: readonly [T, ...T[]], item: T, step: Step) {
  const [next] = around(items, item, step);
  return next as T;
}

export function toggle<T>(set: ReadonlySet<T>, value: T) {
  const next = new Set(set);
  if (!next.delete(value)) {
    next.add(value);
  }
  return next;
}
