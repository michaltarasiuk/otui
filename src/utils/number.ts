const integerFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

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
  return integerFormat.format(value);
}

export function formatCount(count: number, noun: string, plural = `${noun}s`) {
  return `${formatInteger(count)} ${count === 1 ? noun : plural}`;
}

export function formatShownCount(shown: number, total: number, noun: string) {
  const all = formatCount(total, noun);
  return shown === total ? all : `${formatInteger(shown)} of ${all}`;
}
