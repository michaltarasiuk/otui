import { useState } from "react";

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

interface Entry {
  key: number;
  route: AppRoute;
  returnTo?: Tab;
}

export interface RouterState {
  tab: Tab;
  entries: Entry[];
  nextKey: number;
}

const INITIAL_ENTRIES: Entry[] = [
  { key: 0, route: { page: "traces" } },
  { key: 1, route: { page: "metrics" } },
  { key: 2, route: { page: "logs" } },
];

const INITIAL_STATE: RouterState = { tab: "traces", entries: INITIAL_ENTRIES, nextKey: 3 };

export function getCurrentEntry({ tab, entries }: RouterState) {
  return entries.findLast(({ route }) => PAGE_TABS[route.page] === tab);
}

function push({ tab, entries, nextKey }: RouterState, route: AppRoute): RouterState {
  return {
    tab: PAGE_TABS[route.page],
    entries: [...entries, { key: nextKey, route, returnTo: tab }],
    nextKey: nextKey + 1,
  };
}

function replace(state: RouterState, route: AppRoute): RouterState {
  const current = getCurrentEntry(state);
  return {
    ...state,
    entries: state.entries.map((entry) => (entry === current ? { ...entry, route } : entry)),
  };
}

function back(state: RouterState): RouterState {
  const current = getCurrentEntry(state);
  if (!isDefined(current?.returnTo)) {
    return state;
  }
  return {
    ...state,
    tab: current.returnTo,
    entries: state.entries.filter((entry) => entry !== current),
  };
}

function selectTab(state: RouterState, tab: Tab): RouterState {
  if (tab === state.tab) {
    return state;
  }
  return {
    ...state,
    tab,
    entries: state.entries.map((entry) =>
      isDefined(entry.returnTo) ? { ...entry, returnTo: PAGE_TABS[entry.route.page] } : entry,
    ),
  };
}

export function useAppRouter() {
  const [state, setState] = useState(INITIAL_STATE);

  const router: Router = {
    push(route) {
      setState((s) => push(s, route));
    },
    replace(route) {
      setState((s) => replace(s, route));
    },
    back() {
      setState((s) => back(s));
    },
  };

  return {
    state,
    router,
    selectTab(tab: Tab) {
      setState((s) => selectTab(s, tab));
    },
    reset() {
      setState((s) => ({ ...s, entries: INITIAL_ENTRIES }));
    },
  };
}
