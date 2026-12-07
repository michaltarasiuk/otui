import { Activity, createContext, use, useDeferredValue, useState } from "react";

import type { Metric } from "#metrics/metric.ts";
import { isDefined } from "#utils/is-defined.ts";

export type Tab = "traces" | "metrics" | "logs";

type To =
  | { page: "traces" }
  | { page: "trace"; traceId: string; spanId: string | null }
  | { page: "compare"; before: string; after: string }
  | { page: "metrics" }
  | { page: "series"; metric: Metric }
  | { page: "logs"; traceId?: string; spanId?: string };

type Page = To["page"];

type Params<P extends Page> = Extract<To, { page: P }>;

const PAGE_TABS: Record<Page, Tab> = {
  traces: "traces",
  trace: "traces",
  compare: "traces",
  metrics: "metrics",
  series: "metrics",
  logs: "logs",
};

interface Location {
  tab: Tab;
  stacks: Record<Tab, To[]>;
}

interface History {
  location: Location;
  previous: Location[];
}

const START_LOCATION: Location = {
  tab: "traces",
  stacks: {
    traces: [{ page: "traces" }],
    metrics: [{ page: "metrics" }],
    logs: [{ page: "logs" }],
  },
};

function visit({ stacks }: Location, to: To, replace: boolean): Location {
  const tab = PAGE_TABS[to.page];
  const stack = stacks[tab];
  const below = replace && stack.at(-1)?.page === to.page ? stack.slice(0, -1) : stack;
  return { tab, stacks: { ...stacks, [tab]: [...below, to] } };
}

function close({ tab, stacks }: Location): Location {
  return { tab, stacks: { ...stacks, [tab]: stacks[tab].slice(0, -1) } };
}

function canGoBack({ location, previous }: History) {
  return previous.length > 0 || location.stacks[location.tab].length > 1;
}

function back({ location, previous }: History): History {
  const last = previous.at(-1);
  if (!isDefined(last)) {
    return { location: close(location), previous };
  }
  return { location: last, previous: previous.slice(0, -1) };
}

export function useRouter() {
  const [history, setHistory] = useState<History>({ location: START_LOCATION, previous: [] });
  const deferredHistory = useDeferredValue(history);

  return {
    tab: history.location.tab,
    location: deferredHistory.location,
    canGoBack: canGoBack(deferredHistory),
    back: () => {
      setHistory((history) => back(history));
    },
    navigate: (to: To, { replace = false } = {}) => {
      setHistory(({ location, previous }) => ({
        location: visit(location, to, replace),
        previous: replace ? previous : [...previous, location],
      }));
    },
    selectTab: (tab: Tab) => {
      setHistory((history) =>
        tab === history.location.tab
          ? history
          : { location: { ...history.location, tab }, previous: [] },
      );
    },
    reset: () => {
      setHistory(({ location }) => ({
        location: { ...START_LOCATION, tab: location.tab },
        previous: [],
      }));
    },
  };
}

const LocationContext = createContext<Location>(START_LOCATION);

interface RoutesProps {
  location: Location;
  children: React.ReactNode;
}

export function Routes({ location, children }: RoutesProps) {
  return <LocationContext value={location}>{children}</LocationContext>;
}

interface RouteProps<P extends Page> {
  page: P;
  children: (params: Params<P>) => React.ReactNode;
}

function isPage<P extends Page>(to: To, page: P): to is Params<P> {
  return to.page === page;
}

export function Route<P extends Page>({ page, children }: RouteProps<P>) {
  const { tab, stacks } = use(LocationContext);
  const pageTab = PAGE_TABS[page];
  const stack = stacks[pageTab];

  return stack.map((to, index) => {
    if (!isPage(to, page)) {
      return null;
    }
    const visible = pageTab === tab && index === stack.length - 1;
    return (
      <Activity key={index} mode={visible ? "visible" : "hidden"}>
        {children(to)}
      </Activity>
    );
  });
}
