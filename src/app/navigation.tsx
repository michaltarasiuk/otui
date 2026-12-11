import { createContext, use, useDeferredValue, useState } from "react";

import type { Metric } from "#metrics/metric.ts";
import { isDefined } from "#utils/is-defined.ts";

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
  traces: [{ key: "traces", name: "traces" }],
  metrics: [{ key: "metrics", name: "metrics" }],
  logs: [{ key: "logs", name: "logs" }],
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

function replace(pages: Pages, to: To): Pages {
  const { tab, stacks } = pages;
  const { key, returnTo } = currentPage(pages);
  return {
    tab,
    stacks: { ...stacks, [tab]: [...stacks[tab].slice(0, -1), { ...to, key, returnTo }] },
  };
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
    replace: (to: To) => setPages((pages) => replace(pages, to)),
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
