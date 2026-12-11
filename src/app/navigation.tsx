import { createContext, use, useDeferredValue, useState } from "react";

import { FIRST_LOGS_STATE, type LogsState } from "#logs/logs-page.tsx";
import { FIRST_METRICS_STATE, type MetricsState } from "#metrics/list/metrics-page.tsx";
import type { Metric } from "#metrics/metric.ts";
import type { SeriesState } from "#metrics/series/series-page.tsx";
import type { CompareState } from "#traces/compare/trace-compare-page.tsx";
import { FIRST_TRACES_STATE, type TracesState } from "#traces/list/traces-page.tsx";
import type { WaterfallState } from "#traces/waterfall/waterfall-page.tsx";
import { isDefined } from "#utils/is-defined.ts";

export type Tab = "traces" | "metrics" | "logs";

export type To =
  | { name: "traces"; state: TracesState }
  | { name: "trace"; traceId: string; spanId: string | null; state: WaterfallState }
  | { name: "compare"; before: string; after: string; state: CompareState }
  | { name: "metrics"; state: MetricsState }
  | { name: "series"; metric: Metric; state: SeriesState }
  | { name: "logs"; state: LogsState };

export type Page = To & { key: string; returnTo?: Tab };

type Stacks = Record<Tab, Page[]>;

interface Pages {
  tab: Tab;
  stacks: Stacks;
}

const TABS_OF_PAGES: Record<To["name"], Tab> = {
  traces: "traces",
  trace: "traces",
  compare: "traces",
  metrics: "metrics",
  series: "metrics",
  logs: "logs",
};

const FIRST_STACKS: Stacks = {
  traces: [{ key: "traces", name: "traces", state: FIRST_TRACES_STATE }],
  metrics: [{ key: "metrics", name: "metrics", state: FIRST_METRICS_STATE }],
  logs: [{ key: "logs", name: "logs", state: FIRST_LOGS_STATE }],
};

function currentPage({ tab, stacks }: Pages) {
  return stacks[tab].at(-1)!;
}

export function allPages({ stacks }: Pages) {
  return [...stacks.traces, ...stacks.metrics, ...stacks.logs];
}

function canGoBack({ tab, stacks }: Pages) {
  return stacks[tab].length > 1;
}

function open({ tab, stacks }: Pages, to: To): Pages {
  const toTab = TABS_OF_PAGES[to.name];
  const page = { ...to, key: crypto.randomUUID(), returnTo: toTab === tab ? undefined : tab };
  return { tab: toTab, stacks: { ...stacks, [toTab]: [...stacks[toTab], page] } };
}

function mapStacks({ traces, metrics, logs }: Stacks, map: (page: Page) => Page): Stacks {
  return {
    traces: traces.map((page) => map(page)),
    metrics: metrics.map((page) => map(page)),
    logs: logs.map((page) => map(page)),
  };
}

function updatePage({ tab, stacks }: Pages, key: string, update: (page: Page) => Page): Pages {
  return { tab, stacks: mapStacks(stacks, (page) => (page.key === key ? update(page) : page)) };
}

function back(pages: Pages): Pages {
  if (!canGoBack(pages)) {
    return pages;
  }
  const { tab, stacks } = pages;
  return {
    tab: currentPage(pages).returnTo ?? tab,
    stacks: { ...stacks, [tab]: stacks[tab].slice(0, -1) },
  };
}

function switchTab(pages: Pages, tab: Tab): Pages {
  if (tab === pages.tab) {
    return pages;
  }
  return { tab, stacks: mapStacks(pages.stacks, (page) => ({ ...page, returnTo: undefined })) };
}

function useNavigationState() {
  const [pages, setPages] = useState<Pages>({ tab: "traces", stacks: FIRST_STACKS });
  const shown = useDeferredValue(pages);

  return {
    tab: pages.tab,
    shown,
    currentPage: currentPage(shown),
    canGoBack: canGoBack(shown),
    open: (to: To) => setPages((pages) => open(pages, to)),
    livePage: (page: Page) => allPages(pages).find(({ key }) => key === page.key) ?? page,
    updatePage: (key: string, update: (page: Page) => Page) =>
      setPages((pages) => updatePage(pages, key, update)),
    back: () => setPages((pages) => back(pages)),
    switchTab: (tab: Tab) => setPages((pages) => switchTab(pages, tab)),
    restartTab: () => setPages(({ tab }) => ({ tab, stacks: FIRST_STACKS })),
  };
}

type Navigation = ReturnType<typeof useNavigationState>;

const NavigationContext = createContext<Navigation | undefined>(undefined);

export function useNavigation() {
  const navigation = use(NavigationContext);
  if (!isDefined(navigation)) {
    throw new Error("useNavigation must be used within a NavigationProvider");
  }
  return navigation;
}

interface NavigationProviderProps {
  children: React.ReactNode;
}

export function NavigationProvider({ children }: NavigationProviderProps) {
  return <NavigationContext value={useNavigationState()}>{children}</NavigationContext>;
}
