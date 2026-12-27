export type Direction = 1 | -1;

export function getLast<T>(items: readonly [T, ...T[]]) {
  return items.at(-1) as T;
}

export function toRotated<T>(items: readonly T[], start: number) {
  return [...items.slice(start), ...items.slice(0, start)];
}

export function takeWhile<T>(items: readonly T[], isMatch: (item: T) => boolean) {
  const end = items.findIndex((item) => !isMatch(item));
  return end === -1 ? [...items] : items.slice(0, end);
}

export function cycle<T>(items: readonly [T, ...T[]], item: T, direction: Direction) {
  const index = items.indexOf(item);
  if (index === -1) {
    return direction === 1 ? items[0] : getLast(items);
  }
  return items.at((index + direction) % items.length) as T;
}

export function findNext<T>(
  items: readonly T[],
  from: number,
  direction: Direction,
  isMatch: (item: T) => boolean,
) {
  return direction === 1
    ? toRotated(items, from + 1).find((item) => isMatch(item))
    : toRotated(items, from).findLast((item) => isMatch(item));
}
