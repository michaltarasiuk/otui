import { clamp } from "#utils/number.ts";

export interface Scroll {
  top: number;
  index: number;
}

export function scrollTo(scroll: Scroll, index: number, size: number, count: number): Scroll {
  const isOutside = index < scroll.top || index >= scroll.top + size;
  const top = index !== scroll.index || isOutside ? index - Math.floor(size / 2) : scroll.top;
  return { top: clamp(top, 0, Math.max(0, count - size)), index };
}

export function scrollIndicatorLine(top: number, size: number, count: number) {
  const lastTop = count - size;
  return lastTop > 0 ? Math.round((top / lastTop) * (size - 1)) : 0;
}
