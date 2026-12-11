import { Activity, Suspense, use } from "react";

import { LogsPage } from "#logs/logs-page.tsx";
import { MetricsPage } from "#metrics/list/metrics-page.tsx";
import { SeriesPage } from "#metrics/series/series-page.tsx";
import { TraceComparePage } from "#traces/compare/trace-compare-page.tsx";
import { TracesPage } from "#traces/list/traces-page.tsx";
import { WaterfallPage } from "#traces/waterfall/waterfall-page.tsx";
import { ErrorBoundary } from "#ui/error-boundary.tsx";
import { FooterContext } from "#ui/keys/footer.tsx";
import { assertNever } from "#utils/assert-never.ts";

import { allPages, type Page, useNavigation } from "./navigation.tsx";
import { PageError, PageLoading } from "./page-fallback.tsx";
import { Content } from "./window.tsx";

interface ShownPageProps {
  page: Page;
}

function ShownPage({ page }: ShownPageProps) {
  const { canGoBack, open, replace, back } = useNavigation();

  const optionalBack = canGoBack ? back : undefined;

  function openTrace(traceId: string, spanId: string | null) {
    open({ name: "trace", traceId, spanId });
  }

  function compare(before: string, after: string) {
    open({ name: "compare", before, after });
  }

  switch (page.name) {
    case "traces":
      return (
        <ErrorBoundary fallback={<PageError text="Failed to load traces" onBack={optionalBack} />}>
          <TracesPage
            onOpen={(traceId, spanId) => openTrace(traceId, spanId)}
            onCompare={(before, after) => compare(before, after)}
            onBack={optionalBack}
          />
        </ErrorBoundary>
      );
    case "compare":
      return (
        <ErrorBoundary fallback={<PageError text="Failed to load traces" onBack={back} />}>
          <TraceComparePage
            before={page.before}
            after={page.after}
            onBack={back}
            onOpenTrace={(traceId, spanId) => openTrace(traceId, spanId)}
          />
        </ErrorBoundary>
      );
    case "trace":
      return (
        <ErrorBoundary fallback={<PageError text="Failed to load trace" onBack={back} />}>
          <WaterfallPage
            traceId={page.traceId}
            spanId={page.spanId}
            onBack={back}
            onCompare={(before, after) => compare(before, after)}
            onOpenLogs={(spanId) => open({ name: "logs", traceId: page.traceId, spanId })}
            onOpenTrace={(traceId, spanId) => openTrace(traceId, spanId)}
          />
        </ErrorBoundary>
      );
    case "metrics":
      return (
        <ErrorBoundary fallback={<PageError text="Failed to load metrics" />}>
          <MetricsPage onOpen={(metric) => open({ name: "series", metric })} />
        </ErrorBoundary>
      );
    case "series":
      return (
        <ErrorBoundary fallback={<PageError text="Failed to load metric" onBack={back} />}>
          <SeriesPage
            metric={page.metric}
            onBack={back}
            onOpenTrace={(traceId, spanId) => openTrace(traceId, spanId)}
          />
        </ErrorBoundary>
      );
    case "logs":
      return (
        <ErrorBoundary fallback={<PageError text="Failed to load logs" onBack={optionalBack} />}>
          <LogsPage
            traceId={page.traceId}
            spanId={page.spanId}
            onTraceChange={(traceId) => replace({ name: "logs", traceId })}
            onOpenTrace={(traceId, spanId) => openTrace(traceId, spanId)}
            onBack={optionalBack}
          />
        </ErrorBoundary>
      );
    default:
      return assertNever(page);
  }
}

export function PageOutlet() {
  const { shown, currentPage } = useNavigation();
  const footer = use(FooterContext);

  return (
    <Content>
      <Suspense fallback={<PageLoading />}>
        {allPages(shown).map((page) => {
          const isCurrent = page.key === currentPage.key;
          return (
            <Activity key={page.key} mode={isCurrent ? "visible" : "hidden"}>
              <FooterContext value={{ ...footer, shown: isCurrent }}>
                <ShownPage page={page} />
              </FooterContext>
            </Activity>
          );
        })}
      </Suspense>
    </Content>
  );
}
