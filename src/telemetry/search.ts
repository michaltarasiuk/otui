import { isDefined } from "#utils/isDefined.ts";
import { HOUR_MS, MINUTE_MS, SECOND_MS } from "#utils/time.ts";

import { getSearchPattern } from "./searchPattern.ts";

const MS_PER_UNIT = { ns: 1e-6, us: 1e-3, µs: 1e-3, ms: 1, s: SECOND_MS, m: MINUTE_MS, h: HOUR_MS };

const durationRe = /^(\d+(?:\.\d+)?)(ns|us|µs|ms|s|m|h)?$/;

export function parseDuration(text: string) {
  const match = durationRe.exec(text);
  if (!isDefined(match)) {
    return undefined;
  }
  const [, amount, unit = "ms"] = match;
  return Number(amount) * MS_PER_UNIT[unit as keyof typeof MS_PER_UNIT];
}

const OPERATORS = ["=", "!=", ">", ">=", "<", "<="] as const;
type Operator = (typeof OPERATORS)[number];

const filterRe = /^([^\s=!<>]+)(!=|>=|<=|=|>|<)(\S*)$/;

interface Filter {
  key: string;
  operator: Operator;
  value: string;
  number: number | null;
}

function isOperator(text: string): text is Operator {
  return OPERATORS.some((operator) => operator === text);
}

function isNumberOperator(operator: Operator) {
  return operator !== "=" && operator !== "!=";
}

function parseNumber(key: string, value: string) {
  if (key === "duration") {
    return parseDuration(value);
  }
  const number = Number(value);
  return value === "" || Number.isNaN(number) ? undefined : number;
}

function parseFilter(term: string): Filter | undefined {
  const match = filterRe.exec(term);
  const [, key, operator, value] = match ?? [];
  if (!isDefined(key) || !isDefined(operator) || !isOperator(operator) || !isDefined(value)) {
    return undefined;
  }
  if (!isNumberOperator(operator)) {
    return { key, operator, value, number: null };
  }
  const number = parseNumber(key, value);
  return isDefined(number) ? { key, operator, value, number } : undefined;
}

export function parseSearch(search: string) {
  const words: string[] = [];
  const filters: Filter[] = [];

  for (const term of search.split(/\s+/)) {
    const filter = parseFilter(term);
    if (isDefined(filter)) {
      filters.push(filter);
    } else if (term !== "") {
      words.push(term);
    }
  }

  return { text: words.join(" "), filters };
}

export function getSearchParams(search: string) {
  const { text, filters } = parseSearch(search);
  return { pattern: getSearchPattern(text), filters: JSON.stringify(filters) };
}
