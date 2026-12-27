import { Activity, Suspense, useDeferredValue } from "react";

import { LogsPage } from "#logs/LogsPage.tsx";
import { MetricsPage } from "#metrics/MetricsPage.tsx";
import { SeriesPage } from "#metrics/SeriesPage.tsx";
import { TraceComparePage } from "#traces/TraceComparePage.tsx";
import { TracePage } from "#traces/TracePage.tsx";
import { TracesPage } from "#traces/TracesPage.tsx";
import { QueryErrorBoundary } from "#ui/QueryErrorBoundary.tsx";
import { PageContext } from "#ui/router.tsx";

import { PageError, PageLoading } from "./PageFallback.tsx";
import { getAllEntries, getCurrentEntry, type PageName, type RouterState } from "./router.ts";

const PAGES: Record<PageName, { component: () => React.ReactNode; errorText: string }> = {
  traces: { component: TracesPage, errorText: "Failed to load traces" },
  trace: { component: TracePage, errorText: "Failed to load trace" },
  compare: { component: TraceComparePage, errorText: "Failed to load traces" },
  metrics: { component: MetricsPage, errorText: "Failed to load metrics" },
  series: { component: SeriesPage, errorText: "Failed to load metric" },
  logs: { component: LogsPage, errorText: "Failed to load logs" },
};

interface PageOutletProps {
  state: RouterState;
}

export function PageOutlet({ state: latestState }: PageOutletProps) {
  const state = useDeferredValue(latestState);
  const current = getCurrentEntry(state);

  return (
    <box flexGrow={1}>
      <Suspense fallback={<PageLoading />}>
        {getAllEntries(state).map(({ entry, canGoBack }) => {
          const { component: Page, errorText } = PAGES[entry.route.page];
          return (
            <Activity key={entry.key} mode={entry === current ? "visible" : "hidden"}>
              <PageContext value={{ route: entry.route, canGoBack }}>
                <QueryErrorBoundary fallback={<PageError text={errorText} />}>
                  <Page />
                </QueryErrorBoundary>
              </PageContext>
            </Activity>
          );
        })}
      </Suspense>
    </box>
  );
}
