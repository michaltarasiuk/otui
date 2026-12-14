import { createContext, use, useReducer } from "react";

import type { Metric } from "#metrics/metric.ts";
import { type NavigateOptions, RouterContext } from "#ui/router.tsx";
import { assertNever } from "#utils/assertNever.ts";
import { isDefined } from "#utils/isDefined.ts";

export type Tab = "traces" | "metrics" | "logs";

type Location =
  | { to: "/traces" }
  | { to: "/traces/$traceId"; params: { traceId: string }; search?: { spanId?: string } }
  | { to: "/traces/$before/vs/$after"; params: { before: string; after: string } }
  | { to: "/metrics" }
  | { to: "/metrics/series"; search: { metric: Metric } }
  | { to: "/logs"; search?: { traceId?: string; spanId?: string } };

declare module "#ui/router.tsx" {
  interface Register {
    location: Location;
  }
}

export type To = Location["to"];

type HistoryEntry = Location & { key: string; returnTo?: Tab };

type Histories = Record<Tab, HistoryEntry[]>;

interface RouterState {
  tab: Tab;
  histories: Histories;
}

interface ACTION_PUSH {
  type: "PUSH";
  payload: HistoryEntry;
}
interface ACTION_REPLACE {
  type: "REPLACE";
  payload: Location;
}
interface ACTION_BACK {
  type: "BACK";
}
interface ACTION_SELECT_TAB {
  type: "SELECT_TAB";
  payload: Tab;
}
interface ACTION_RESET {
  type: "RESET";
}

type RouterAction = ACTION_PUSH | ACTION_REPLACE | ACTION_BACK | ACTION_SELECT_TAB | ACTION_RESET;

const ROUTE_TABS: Record<To, Tab> = {
  "/traces": "traces",
  "/traces/$traceId": "traces",
  "/traces/$before/vs/$after": "traces",
  "/metrics": "metrics",
  "/metrics/series": "metrics",
  "/logs": "logs",
};

const INITIAL_HISTORIES: Histories = {
  traces: [{ key: "traces", to: "/traces" }],
  metrics: [{ key: "metrics", to: "/metrics" }],
  logs: [{ key: "logs", to: "/logs" }],
};

const INITIAL_ROUTER_STATE: RouterState = { tab: "traces", histories: INITIAL_HISTORIES };

function currentEntry({ tab, histories }: RouterState) {
  return histories[tab].at(-1)!;
}

export function allEntries({ histories }: RouterState) {
  return [histories.traces, histories.metrics, histories.logs].flatMap((history) =>
    history.map((entry, index) => ({ entry, canGoBack: index > 0 })),
  );
}

function mapHistories(
  { traces, metrics, logs }: Histories,
  map: (entry: HistoryEntry) => HistoryEntry,
): Histories {
  return {
    traces: traces.map((entry) => map(entry)),
    metrics: metrics.map((entry) => map(entry)),
    logs: logs.map((entry) => map(entry)),
  };
}

function reduceHistories(state: RouterState, action: RouterAction): RouterState {
  let { tab, histories } = state;

  switch (action.type) {
    case "PUSH": {
      const entryTab = ROUTE_TABS[action.payload.to];
      const entry = { ...action.payload, returnTo: entryTab === tab ? undefined : tab };
      histories = { ...histories, [entryTab]: [...histories[entryTab], entry] };
      break;
    }
    case "REPLACE": {
      const { key, returnTo } = currentEntry(state);
      const entry = { ...action.payload, key, returnTo };
      histories = { ...histories, [tab]: [...histories[tab].slice(0, -1), entry] };
      break;
    }
    case "BACK":
      if (histories[tab].length > 1) {
        const { returnTo } = currentEntry(state);
        histories = { ...histories, [tab]: histories[tab].slice(0, -1) };
        tab = returnTo ?? tab;
      }
      break;
    case "SELECT_TAB":
      if (action.payload !== tab) {
        histories = mapHistories(histories, (entry) => ({ ...entry, returnTo: undefined }));
      }
      break;
    case "RESET":
      histories = INITIAL_HISTORIES;
      break;
  }

  if (tab === state.tab && histories === state.histories) {
    return state;
  }
  return { ...state, tab, histories };
}

function reduceTab(state: RouterState, action: RouterAction): RouterState {
  let { tab } = state;

  switch (action.type) {
    case "PUSH":
      tab = ROUTE_TABS[action.payload.to];
      break;
    case "SELECT_TAB":
      tab = action.payload;
      break;
    default:
      break;
  }

  if (tab === state.tab) {
    return state;
  }
  return { ...state, tab };
}

function reduceRouterState(state: RouterState, action: RouterAction): RouterState {
  switch (action.type) {
    case "PUSH":
    case "REPLACE":
    case "BACK":
    case "SELECT_TAB":
    case "RESET":
      state = reduceHistories(state, action);
      state = reduceTab(state, action);
      return state;
    default:
      return assertNever(action);
  }
}

interface RouterStore {
  state: RouterState;
  selectTab: (tab: Tab) => void;
  reset: () => void;
}

const RouterStoreContext = createContext<RouterStore | undefined>(undefined);

export function useRouterStore() {
  const routerStore = use(RouterStoreContext);
  if (!isDefined(routerStore)) {
    throw new Error("useRouterStore must be used within a RouterProvider");
  }
  return routerStore;
}

interface RouterProviderProps {
  children: React.ReactNode;
}

export function RouterProvider({ children }: RouterProviderProps) {
  const [state, dispatch] = useReducer(reduceRouterState, INITIAL_ROUTER_STATE);

  function navigate({ replace = false, ...location }: NavigateOptions) {
    if (replace) {
      dispatch({ type: "REPLACE", payload: location });
    } else {
      dispatch({ type: "PUSH", payload: { ...location, key: crypto.randomUUID() } });
    }
  }

  return (
    <RouterContext value={{ navigate, history: { back: () => dispatch({ type: "BACK" }) } }}>
      <RouterStoreContext
        value={{
          state,
          selectTab: (tab) => dispatch({ type: "SELECT_TAB", payload: tab }),
          reset: () => dispatch({ type: "RESET" }),
        }}
      >
        {children}
      </RouterStoreContext>
    </RouterContext>
  );
}
