const integerFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}

export function round(value: number, digits: number) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function roundSignificant(value: number, digits: number) {
  return Number(value.toPrecision(digits));
}

export function formatInteger(value: number) {
  return integerFormatter.format(value);
}

export function formatCount(count: number, item: string, plural = `${item}s`) {
  return `${formatInteger(count)} ${count === 1 ? item : plural}`;
}

export function formatShownCount(shown: number, total: number, item: string) {
  const all = formatCount(total, item);
  return shown === total ? all : `${formatInteger(shown)} of ${all}`;
}
