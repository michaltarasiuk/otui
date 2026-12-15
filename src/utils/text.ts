import { isDefined } from "./isDefined.ts";
import { formatCount } from "./number.ts";

const collator = new Intl.Collator("en-US", { numeric: true });

export function collapseWhitespace(text: string) {
  return text.trim().replace(/\s+/g, " ");
}

export function indent(depth: number) {
  return "  ".repeat(depth);
}

export function shortId(id: string) {
  return id.slice(0, 8);
}

export function truncate(text: string, maxLength: number) {
  if (text.length <= maxLength) {
    return text;
  }
  const remaining = formatCount(text.length - maxLength, "more character", "more characters");
  return `${text.slice(0, maxLength)}… (${remaining})`;
}

export function compareText(a: string, b: string) {
  return collator.compare(a, b);
}

export function formatJson(text: string) {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === "object" && isDefined(value) ? JSON.stringify(value, null, 2) : text;
  } catch {
    return text;
  }
}
