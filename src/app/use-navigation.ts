import { useDeferredValue, useState } from "react";

import type { Metric } from "#metrics/metric.ts";

export type Tab = "traces" | "metrics" | "logs";

export type To =
  | { name: "traces" }
  | { name: "trace"; traceId: string; spanId: string | null }
  | { name: "compare"; before: string; after: string }
  | { name: "metrics" }
  | { name: "series"; metric: Metric }
  | { name: "logs"; traceId?: string; spanId?: string };

export type Page = To & { key: string };

const TABS_OF_PAGES: Record<To["name"], Tab> = {
  traces: "traces",
  trace: "traces",
  compare: "traces",
  metrics: "metrics",
  series: "metrics",
  logs: "logs",
};

const FIRST_PAGES: Page[] = [
  { key: "traces", name: "traces" },
  { key: "metrics", name: "metrics" },
  { key: "logs", name: "logs" },
];

function tabOf(page: Page) {
  return TABS_OF_PAGES[page.name];
}

function currentPage(pages: Page[]) {
  return pages.at(-1)!;
}

function bringForward(pages: Page[], tab: Tab) {
  return [
    ...pages.filter((page) => tabOf(page) !== tab),
    ...pages.filter((page) => tabOf(page) === tab),
  ];
}

function canGoBack(pages: Page[]) {
  const tab = tabOf(currentPage(pages));
  return pages.filter((page) => tabOf(page) === tab).length > 1;
}

export function useNavigation() {
  const [pages, setPages] = useState(() => bringForward(FIRST_PAGES, "traces"));
  const deferredPages = useDeferredValue(pages);

  return {
    tab: tabOf(currentPage(pages)),
    pages: deferredPages,
    canGoBack: canGoBack(deferredPages),
    navigate: (to: To) => {
      const key = crypto.randomUUID();
      setPages((pages) => [...pages, { ...to, key }]);
    },
    replace: (to: To) => {
      setPages((pages) => [...pages.slice(0, -1), { ...to, key: currentPage(pages).key }]);
    },
    back: () => {
      setPages((pages) => (canGoBack(pages) ? pages.slice(0, -1) : pages));
    },
    selectTab: (tab: Tab) => {
      setPages((pages) => (tab === tabOf(currentPage(pages)) ? pages : bringForward(pages, tab)));
    },
    reset: () => {
      setPages((pages) => bringForward(FIRST_PAGES, tabOf(currentPage(pages))));
    },
  };
}
