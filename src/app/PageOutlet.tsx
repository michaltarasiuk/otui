import { Activity, Suspense, useDeferredValue } from "react";

import { LogsPage } from "#logs/LogsPage.tsx";
import { MetricsPage } from "#metrics/MetricsPage.tsx";
import { SeriesPage } from "#metrics/SeriesPage.tsx";
import { TraceComparePage } from "#traces/TraceComparePage.tsx";
import { TracesPage } from "#traces/TracesPage.tsx";
import { WaterfallPage } from "#traces/WaterfallPage.tsx";
import { ErrorBoundary } from "#ui/ErrorBoundary.tsx";
import { MatchContext } from "#ui/router.tsx";

import { PageError, PageLoading } from "./PageFallback.tsx";
import { allEntries, type To, useRouterStore } from "./router.tsx";
import { Content } from "./Window.tsx";

interface Route {
  component: () => React.ReactNode;
  errorText: string;
}

const ROUTES: Record<To, Route> = {
  "/traces": { component: TracesPage, errorText: "Failed to load traces" },
  "/traces/$traceId": { component: WaterfallPage, errorText: "Failed to load trace" },
  "/traces/$before/vs/$after": { component: TraceComparePage, errorText: "Failed to load traces" },
  "/metrics": { component: MetricsPage, errorText: "Failed to load metrics" },
  "/metrics/series": { component: SeriesPage, errorText: "Failed to load metric" },
  "/logs": { component: LogsPage, errorText: "Failed to load logs" },
};

export function PageOutlet() {
  const state = useDeferredValue(useRouterStore().state);

  const currentEntry = state.histories[state.tab].at(-1)!;

  return (
    <Content>
      <Suspense fallback={<PageLoading />}>
        {allEntries(state).map(({ entry, canGoBack }) => {
          const isCurrent = entry.key === currentEntry.key;
          const { component: Page, errorText } = ROUTES[entry.to];
          return (
            <Activity key={entry.key} mode={isCurrent ? "visible" : "hidden"}>
              <MatchContext value={{ location: entry, canGoBack }}>
                <ErrorBoundary fallback={<PageError text={errorText} />}>
                  <Page />
                </ErrorBoundary>
              </MatchContext>
            </Activity>
          );
        })}
      </Suspense>
    </Content>
  );
}
