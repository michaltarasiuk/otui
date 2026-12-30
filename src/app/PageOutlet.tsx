import { Activity, Suspense, useDeferredValue } from "react";

import { LogsPage } from "#logs/LogsPage.tsx";
import { MetricsPage } from "#metrics/MetricsPage.tsx";
import { SeriesPage } from "#metrics/SeriesPage.tsx";
import { TraceComparePage } from "#traces/TraceComparePage.tsx";
import { TracePage } from "#traces/TracePage.tsx";
import { TracesPage } from "#traces/TracesPage.tsx";
import { QueryErrorBoundary } from "#ui/QueryErrorBoundary.tsx";
import { CanGoBackContext, type Route } from "#ui/router.tsx";
import { assertNever } from "#utils/error.ts";
import { isDefined } from "#utils/isDefined.ts";

import { PageError, PageLoading } from "./PageFallback.tsx";
import { getCurrentEntry, type PageName, type RouterState } from "./router.ts";

const ERROR_TEXTS: Record<PageName, string> = {
  traces: "Failed to load traces",
  trace: "Failed to load trace",
  compare: "Failed to load traces",
  metrics: "Failed to load metrics",
  series: "Failed to load metric",
  logs: "Failed to load logs",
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
        {state.entries.map((entry) => (
          <Activity key={entry.key} mode={entry === current ? "visible" : "hidden"}>
            <CanGoBackContext value={isDefined(entry.returnTo)}>
              <QueryErrorBoundary fallback={<PageError text={ERROR_TEXTS[entry.route.page]} />}>
                <Page route={entry.route} />
              </QueryErrorBoundary>
            </CanGoBackContext>
          </Activity>
        ))}
      </Suspense>
    </box>
  );
}

interface PageProps {
  route: Route;
}

function Page({ route }: PageProps) {
  switch (route.page) {
    case "traces":
      return <TracesPage />;
    case "trace":
      return <TracePage traceId={route.traceId} spanId={route.spanId} />;
    case "compare":
      return <TraceComparePage before={route.before} after={route.after} />;
    case "metrics":
      return <MetricsPage />;
    case "series":
      return <SeriesPage metric={route.metric} />;
    case "logs":
      return <LogsPage traceId={route.traceId} spanId={route.spanId} />;
    default:
      return assertNever(route);
  }
}
