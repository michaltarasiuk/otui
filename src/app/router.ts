import { useRef, useState } from "react";

import type { Metric } from "#metrics/metric.ts";
import type { Router } from "#ui/router.tsx";
import { isDefined } from "#utils/isDefined.ts";

export type Tab = "traces" | "metrics" | "logs";

type AppRoute =
  | { page: "traces" }
  | { page: "trace"; traceId: string; spanId?: string }
  | { page: "compare"; before: string; after: string }
  | { page: "metrics" }
  | { page: "series"; metric: Metric }
  | { page: "logs"; traceId?: string; spanId?: string };

declare module "#ui/router.tsx" {
  interface RouteRegistry {
    route: AppRoute;
  }
}

export type PageName = AppRoute["page"];

const PAGE_TABS: Record<PageName, Tab> = {
  traces: "traces",
  trace: "traces",
  compare: "traces",
  metrics: "metrics",
  series: "metrics",
  logs: "logs",
};

export interface Entry {
  key: number;
  route: AppRoute;
  canGoBack: boolean;
}

type Entries = [current: Entry, ...rest: Entry[]];

const INITIAL_ENTRIES: Entries = [
  { key: 0, route: { page: "traces" }, canGoBack: false },
  { key: 1, route: { page: "metrics" }, canGoBack: false },
  { key: 2, route: { page: "logs" }, canGoBack: false },
];

function getTab({ route }: Entry) {
  return PAGE_TABS[route.page];
}

function moveTabToFront(entries: Entries, tab: Tab): Entries {
  const [current, ...rest] = entries.filter((entry) => getTab(entry) === tab);
  if (!isDefined(current) || current === entries[0]) {
    return entries;
  }
  return [current, ...rest, ...entries.filter((entry) => getTab(entry) !== tab)];
}

export function useAppRouter() {
  const [entries, setEntries] = useState(INITIAL_ENTRIES);
  const nextKeyRef = useRef(INITIAL_ENTRIES.length);

  function push(route: AppRoute) {
    const key = nextKeyRef.current++;
    setEntries((e) => [{ key, route, canGoBack: true }, ...e]);
  }

  function replace(route: AppRoute) {
    setEntries(([current, ...rest]) => [{ ...current, route }, ...rest]);
  }

  function back() {
    setEntries((e) => {
      const [current, prev, ...rest] = e;
      return current.canGoBack && isDefined(prev) ? [prev, ...rest] : e;
    });
  }

  function selectTab(tab: Tab) {
    setEntries((e) => moveTabToFront(e, tab));
  }

  function reset() {
    setEntries((e) => moveTabToFront(INITIAL_ENTRIES, getTab(e[0])));
  }

  const router: Router = { push, replace, back };
  return { entries, tab: getTab(entries[0]), router, selectTab, reset };
}
