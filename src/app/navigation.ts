import type { Metric } from "#metrics/metric.ts";
import { assertNever } from "#utils/assertNever.ts";

export type Tab = "traces" | "metrics" | "logs";

export type To =
  | { name: "traces" }
  | { name: "trace"; traceId: string; spanId: string | null }
  | { name: "compare"; before: string; after: string }
  | { name: "metrics" }
  | { name: "series"; metric: Metric }
  | { name: "logs"; traceId?: string; spanId?: string };

export type Page = To & { key: string; returnTo?: Tab };

type Stacks = Record<Tab, Page[]>;

export interface NavigationState {
  tab: Tab;
  stacks: Stacks;
}

interface ACTION_OPEN_PAGE {
  type: "OPEN_PAGE";
  payload: To & { key: string };
}
interface ACTION_REPLACE_PAGE {
  type: "REPLACE_PAGE";
  payload: To;
}
interface ACTION_GO_BACK {
  type: "GO_BACK";
}
interface ACTION_SELECT_TAB {
  type: "SELECT_TAB";
  payload: Tab;
}
interface ACTION_RESET {
  type: "RESET";
}

export type NavigationAction =
  | ACTION_OPEN_PAGE
  | ACTION_REPLACE_PAGE
  | ACTION_GO_BACK
  | ACTION_SELECT_TAB
  | ACTION_RESET;
export type NavigationDispatch = (action: NavigationAction) => void;

const PAGE_TABS: Record<To["name"], Tab> = {
  traces: "traces",
  trace: "traces",
  compare: "traces",
  metrics: "metrics",
  series: "metrics",
  logs: "logs",
};

const INITIAL_STACKS: Stacks = {
  traces: [{ key: "traces", name: "traces" }],
  metrics: [{ key: "metrics", name: "metrics" }],
  logs: [{ key: "logs", name: "logs" }],
};

export const INITIAL_NAVIGATION_STATE: NavigationState = { tab: "traces", stacks: INITIAL_STACKS };

export function currentPage({ tab, stacks }: NavigationState) {
  return stacks[tab].at(-1)!;
}

export function allPages({ stacks }: NavigationState) {
  return [stacks.traces, stacks.metrics, stacks.logs].flatMap((stack) =>
    stack.map((page, index) => ({ page, canGoBack: index > 0 })),
  );
}

function mapStacks({ traces, metrics, logs }: Stacks, map: (page: Page) => Page): Stacks {
  return {
    traces: traces.map((page) => map(page)),
    metrics: metrics.map((page) => map(page)),
    logs: logs.map((page) => map(page)),
  };
}

function reduceStacksState(state: NavigationState, action: NavigationAction): NavigationState {
  let { tab, stacks } = state;

  switch (action.type) {
    case "OPEN_PAGE": {
      const pageTab = PAGE_TABS[action.payload.name];
      const page = { ...action.payload, returnTo: pageTab === tab ? undefined : tab };
      stacks = { ...stacks, [pageTab]: [...stacks[pageTab], page] };
      break;
    }
    case "REPLACE_PAGE": {
      const { key, returnTo } = currentPage(state);
      const page = { ...action.payload, key, returnTo };
      stacks = { ...stacks, [tab]: [...stacks[tab].slice(0, -1), page] };
      break;
    }
    case "GO_BACK":
      if (stacks[tab].length > 1) {
        const { returnTo } = currentPage(state);
        stacks = { ...stacks, [tab]: stacks[tab].slice(0, -1) };
        tab = returnTo ?? tab;
      }
      break;
    case "SELECT_TAB":
      if (action.payload !== tab) {
        stacks = mapStacks(stacks, (page) => ({ ...page, returnTo: undefined }));
      }
      break;
    case "RESET":
      stacks = INITIAL_STACKS;
      break;
  }

  if (tab === state.tab && stacks === state.stacks) {
    return state;
  }
  return { ...state, tab, stacks };
}

function reduceTabState(state: NavigationState, action: NavigationAction): NavigationState {
  let { tab } = state;

  switch (action.type) {
    case "OPEN_PAGE":
      tab = PAGE_TABS[action.payload.name];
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

export function reduceNavigationState(
  state: NavigationState,
  action: NavigationAction,
): NavigationState {
  switch (action.type) {
    case "OPEN_PAGE":
    case "REPLACE_PAGE":
    case "GO_BACK":
    case "SELECT_TAB":
    case "RESET":
      state = reduceStacksState(state, action);
      state = reduceTabState(state, action);
      return state;
    default:
      return assertNever(action);
  }
}
