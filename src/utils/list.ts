export type Direction = 1 | -1;

export function cycle<T>(items: readonly [T, ...T[]], item: T, direction: Direction) {
  const index = items.indexOf(item);
  if (index === -1) {
    return direction === 1 ? items[0] : (items.at(-1) as T);
  }
  return items.at((index + direction) % items.length) as T;
}

export function findNext<T>(
  items: readonly T[],
  from: number,
  direction: Direction,
  isMatch: (item: T) => boolean,
) {
  for (let distance = 1; distance <= items.length; distance++) {
    const index = (from + direction * distance + items.length) % items.length;
    if (isMatch(items[index] as T)) {
      return index;
    }
  }
  return undefined;
}
