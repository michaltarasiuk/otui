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
  returnTo: Tab | undefined;
}

interface History {
  past: Entry[];
  current: Entry;
}

type Histories = Record<Tab, History>;

export interface RouterState {
  tab: Tab;
  histories: Histories;
  nextKey: number;
}

function initialHistory(tab: Tab, key: number): History {
  return { past: [], current: { key, route: { page: tab }, returnTo: undefined } };
}

const INITIAL_HISTORIES: Histories = {
  traces: initialHistory("traces", 0),
  metrics: initialHistory("metrics", 1),
  logs: initialHistory("logs", 2),
};

const INITIAL_STATE: RouterState = { tab: "traces", histories: INITIAL_HISTORIES, nextKey: 3 };

export function currentEntry({ tab, histories }: RouterState) {
  return histories[tab].current;
}

export function allEntries({ histories }: RouterState) {
  return [histories.traces, histories.metrics, histories.logs].flatMap(({ past, current }) =>
    [...past, current].map((entry, index) => ({ entry, canGoBack: index > 0 })),
  );
}

function push(state: RouterState, route: AppRoute): RouterState {
  const tab = PAGE_TABS[route.page];
  const { past, current } = state.histories[tab];
  const entry = { key: state.nextKey, route, returnTo: tab === state.tab ? undefined : state.tab };
  return {
    tab,
    histories: { ...state.histories, [tab]: { past: [...past, current], current: entry } },
    nextKey: state.nextKey + 1,
  };
}

function replace(state: RouterState, route: AppRoute): RouterState {
  const { tab, histories } = state;
  const history = histories[tab];
  return {
    ...state,
    histories: { ...histories, [tab]: { ...history, current: { ...history.current, route } } },
  };
}

function back(state: RouterState): RouterState {
  const { tab, histories } = state;
  const { past, current } = histories[tab];
  const previous = past.at(-1);
  if (!isDefined(previous)) {
    return state;
  }
  return {
    ...state,
    tab: current.returnTo ?? tab,
    histories: { ...histories, [tab]: { past: past.slice(0, -1), current: previous } },
  };
}

function clearReturnTo({ past, current }: History): History {
  return {
    past: past.map((entry) => ({ ...entry, returnTo: undefined })),
    current: { ...current, returnTo: undefined },
  };
}

function selectTab(state: RouterState, tab: Tab): RouterState {
  if (tab === state.tab) {
    return state;
  }
  const { traces, metrics, logs } = state.histories;
  return {
    ...state,
    tab,
    histories: {
      traces: clearReturnTo(traces),
      metrics: clearReturnTo(metrics),
      logs: clearReturnTo(logs),
    },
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
      setState((s) => ({ ...s, histories: INITIAL_HISTORIES }));
    },
  };
}
