const textOrder = new Intl.Collator("en-US", { numeric: true });

export function toOneLine(text: string) {
  return text.trim().replace(/\s+/g, " ");
}

export function compareText(a: string, b: string) {
  return textOrder.compare(a, b);
}
