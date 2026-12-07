import { useDeferredValue, useState } from "react";

import type { Metric } from "#metrics/metric.ts";

export type Tab = "traces" | "metrics" | "logs";

export type To =
  | { page: "traces" }
  | { page: "trace"; traceId: string; spanId: string | null }
  | { page: "compare"; before: string; after: string }
  | { page: "metrics" }
  | { page: "series"; metric: Metric }
  | { page: "logs"; traceId?: string; spanId?: string };

const PAGE_TABS: Record<To["page"], Tab> = {
  traces: "traces",
  trace: "traces",
  compare: "traces",
  metrics: "metrics",
  series: "metrics",
  logs: "logs",
};

interface Navigation {
  tab: Tab;
  stacks: Record<Tab, To[]>;
  from: Tab[];
}

const START: Navigation = {
  tab: "traces",
  stacks: {
    traces: [{ page: "traces" }],
    metrics: [{ page: "metrics" }],
    logs: [{ page: "logs" }],
  },
  from: [],
};

export function useRouter() {
  const [navigation, setNavigation] = useState(START);
  const { tab, stacks } = useDeferredValue(navigation);

  return {
    tab: navigation.tab,
    pages: Object.entries(stacks).flatMap(([stackTab, stack]) =>
      stack.map((to, index) => ({
        key: `${stackTab}-${index}-${to.page}`,
        to,
        visible: stackTab === tab && index === stack.length - 1,
      })),
    ),
    canGoBack: stacks[tab].length > 1,
    back: () => {
      setNavigation(({ tab, stacks, from }) => ({
        tab: from.at(-1) ?? tab,
        stacks: { ...stacks, [tab]: stacks[tab].slice(0, -1) },
        from: from.slice(0, -1),
      }));
    },
    navigate: (to: To) => {
      setNavigation(({ tab, stacks, from }) => {
        const target = PAGE_TABS[to.page];
        return {
          tab: target,
          stacks: { ...stacks, [target]: [...stacks[target], to] },
          from: [...from, tab],
        };
      });
    },
    replace: (to: To) => {
      setNavigation(({ stacks, from }) => {
        const target = PAGE_TABS[to.page];
        return {
          tab: target,
          stacks: { ...stacks, [target]: [...stacks[target].slice(0, -1), to] },
          from,
        };
      });
    },
    selectTab: (tab: Tab) => {
      setNavigation((navigation) =>
        tab === navigation.tab ? navigation : { ...navigation, tab, from: [] },
      );
    },
    reset: () => {
      setNavigation(({ tab }) => ({ ...START, tab }));
    },
  };
}
