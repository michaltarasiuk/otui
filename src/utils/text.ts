const collator = new Intl.Collator("en-US", { numeric: true });

export function collapseWhitespace(text: string) {
  return text.trim().replace(/\s+/g, " ");
}

export function compareNatural(a: string, b: string) {
  return collator.compare(a, b);
}
