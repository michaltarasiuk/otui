import { Activity, Suspense, useDeferredValue } from "react";

import { LogsPage } from "#logs/LogsPage.tsx";
import type { Metric } from "#metrics/metric.ts";
import { MetricsPage } from "#metrics/MetricsPage.tsx";
import { SeriesPage } from "#metrics/SeriesPage.tsx";
import { TraceComparePage } from "#traces/TraceComparePage.tsx";
import { TracePage } from "#traces/TracePage.tsx";
import { TracesPage } from "#traces/TracesPage.tsx";
import { BackContext } from "#ui/keys/BackKey.tsx";
import { QueryErrorBoundary } from "#ui/QueryErrorBoundary.tsx";
import { assertNever } from "#utils/error.ts";

import { PageError, PageLoading } from "./PageFallback.tsx";
import type { Entry, PageName, Route, Router } from "./router.ts";

const ERROR_TEXTS: Record<PageName, string> = {
  traces: "Failed to load traces",
  trace: "Failed to load trace",
  compare: "Failed to load traces",
  metrics: "Failed to load metrics",
  series: "Failed to load metric",
  logs: "Failed to load logs",
};

interface PageOutletProps {
  entries: Entry[];
  router: Router;
}

export function PageOutlet({ entries, router }: PageOutletProps) {
  const deferredEntries = useDeferredValue(entries);

  return (
    <box flexGrow={1}>
      <Suspense fallback={<PageLoading />}>
        {deferredEntries.map((entry, i) => (
          <Activity key={entry.key} mode={i === 0 ? "visible" : "hidden"}>
            <BackContext value={entry.canGoBack ? () => router.back() : undefined}>
              <QueryErrorBoundary fallback={<PageError text={ERROR_TEXTS[entry.route.page]} />}>
                <Page route={entry.route} router={router} />
              </QueryErrorBoundary>
            </BackContext>
          </Activity>
        ))}
      </Suspense>
    </box>
  );
}

interface PageProps {
  route: Route;
  router: Router;
}

function Page({ route, router }: PageProps) {
  function handleOpenTrace({ traceId, spanId }: { traceId: string; spanId?: string }) {
    router.push({ page: "trace", traceId, spanId });
  }

  function handleOpenCompare({ before, after }: { before: string; after: string }) {
    router.push({ page: "compare", before, after });
  }

  function handleOpenLogs({ traceId, spanId }: { traceId: string; spanId?: string }) {
    router.push({ page: "logs", traceId, spanId });
  }

  function handleOpenMetric(metric: Metric) {
    router.push({ page: "series", metric });
  }

  switch (route.page) {
    case "traces":
      return <TracesPage onOpenTrace={handleOpenTrace} onOpenCompare={handleOpenCompare} />;
    case "trace":
      return (
        <TracePage
          traceId={route.traceId}
          spanId={route.spanId}
          onOpenTrace={handleOpenTrace}
          onOpenCompare={handleOpenCompare}
          onOpenLogs={handleOpenLogs}
        />
      );
    case "compare":
      return (
        <TraceComparePage before={route.before} after={route.after} onOpenTrace={handleOpenTrace} />
      );
    case "metrics":
      return <MetricsPage onOpenMetric={handleOpenMetric} />;
    case "series":
      return <SeriesPage metric={route.metric} onOpenTrace={handleOpenTrace} />;
    case "logs":
      return (
        <LogsPage
          traceId={route.traceId}
          spanId={route.spanId}
          onOpenTrace={handleOpenTrace}
          onTraceChange={(traceId) => router.replace({ page: "logs", traceId })}
        />
      );
    default:
      return assertNever(route);
  }
}
