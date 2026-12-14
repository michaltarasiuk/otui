import { Activity, Suspense, use, useDeferredValue } from "react";

import { LogsPage } from "#logs/LogsPage.tsx";
import { MetricsPage } from "#metrics/MetricsPage.tsx";
import { SeriesPage } from "#metrics/SeriesPage.tsx";
import { TraceComparePage } from "#traces/TraceComparePage.tsx";
import { TracesPage } from "#traces/TracesPage.tsx";
import { WaterfallPage } from "#traces/WaterfallPage.tsx";
import { ErrorBoundary } from "#ui/ErrorBoundary.tsx";
import { FooterContext } from "#ui/keys/Footer.tsx";
import { MatchContext } from "#ui/router.tsx";

import { PageError, PageLoading } from "./PageFallback.tsx";
import { allEntries, type To, useRouterStore } from "./router.tsx";
import { Content } from "./Window.tsx";

interface Route {
  component: () => React.ReactNode;
  error: string;
}

const ROUTES: Record<To, Route> = {
  "/traces": { component: TracesPage, error: "Failed to load traces" },
  "/traces/$traceId": { component: WaterfallPage, error: "Failed to load trace" },
  "/traces/$before/vs/$after": { component: TraceComparePage, error: "Failed to load traces" },
  "/metrics": { component: MetricsPage, error: "Failed to load metrics" },
  "/metrics/series": { component: SeriesPage, error: "Failed to load metric" },
  "/logs": { component: LogsPage, error: "Failed to load logs" },
};

export function PageOutlet() {
  const footer = use(FooterContext);
  const state = useDeferredValue(useRouterStore().state);

  const current = state.histories[state.tab].at(-1)!;

  return (
    <Content>
      <Suspense fallback={<PageLoading />}>
        {allEntries(state).map(({ entry, canGoBack }) => {
          const isCurrent = entry.key === current.key;
          const { component: Page, error } = ROUTES[entry.to];
          return (
            <Activity key={entry.key} mode={isCurrent ? "visible" : "hidden"}>
              <FooterContext value={{ ...footer, shown: isCurrent }}>
                <MatchContext value={{ location: entry, canGoBack }}>
                  <ErrorBoundary fallback={<PageError text={error} />}>
                    <Page />
                  </ErrorBoundary>
                </MatchContext>
              </FooterContext>
            </Activity>
          );
        })}
      </Suspense>
    </Content>
  );
}
