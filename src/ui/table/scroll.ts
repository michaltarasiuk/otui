export function getScrollIndicatorIndex(startIndex: number, pageSize: number, count: number) {
  const maxStartIndex = count - pageSize;
  return maxStartIndex > 0 ? Math.round((startIndex / maxStartIndex) * (pageSize - 1)) : 0;
}
