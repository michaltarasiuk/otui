export function scrollIndicatorRow(startIndex: number, pageSize: number, rowCount: number) {
  const maxStartIndex = rowCount - pageSize;
  return maxStartIndex > 0 ? Math.round((startIndex / maxStartIndex) * (pageSize - 1)) : 0;
}
