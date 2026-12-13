import { Activity, Suspense, use } from "react";

import { LogsPage } from "#logs/LogsPage.tsx";
import { MetricsPage } from "#metrics/MetricsPage.tsx";
import { SeriesPage } from "#metrics/SeriesPage.tsx";
import { TraceComparePage } from "#traces/TraceComparePage.tsx";
import { TracesPage } from "#traces/TracesPage.tsx";
import { WaterfallPage } from "#traces/WaterfallPage.tsx";
import { ErrorBoundary } from "#ui/ErrorBoundary.tsx";
import { FooterContext } from "#ui/keys/Footer.tsx";
import { assertNever } from "#utils/assertNever.ts";

import {
  allPages,
  currentPage,
  type NavigationDispatch,
  type NavigationState,
  type Page,
  type To,
} from "./navigation.ts";
import { PageError, PageLoading } from "./PageFallback.tsx";
import { Content } from "./Window.tsx";

interface ShownPageProps {
  page: Page;
  canGoBack: boolean;
  dispatch: NavigationDispatch;
}

function ShownPage({ page, canGoBack, dispatch }: ShownPageProps) {
  function open(to: To) {
    dispatch({ type: "OPEN_PAGE", payload: { ...to, key: crypto.randomUUID() } });
  }

  function handleBack() {
    dispatch({ type: "GO_BACK" });
  }

  const onBack = canGoBack ? handleBack : undefined;

  function handleOpenTrace(traceId: string, spanId: string | null) {
    open({ name: "trace", traceId, spanId });
  }

  function handleCompare(before: string, after: string) {
    open({ name: "compare", before, after });
  }

  switch (page.name) {
    case "traces":
      return (
        <ErrorBoundary fallback={<PageError text="Failed to load traces" onBack={onBack} />}>
          <TracesPage
            onOpen={(traceId, spanId) => handleOpenTrace(traceId, spanId)}
            onCompare={(before, after) => handleCompare(before, after)}
            onBack={onBack}
          />
        </ErrorBoundary>
      );
    case "compare":
      return (
        <ErrorBoundary fallback={<PageError text="Failed to load traces" onBack={handleBack} />}>
          <TraceComparePage
            before={page.before}
            after={page.after}
            onBack={handleBack}
            onOpenTrace={(traceId, spanId) => handleOpenTrace(traceId, spanId)}
          />
        </ErrorBoundary>
      );
    case "trace":
      return (
        <ErrorBoundary fallback={<PageError text="Failed to load trace" onBack={handleBack} />}>
          <WaterfallPage
            traceId={page.traceId}
            spanId={page.spanId}
            onBack={handleBack}
            onCompare={(before, after) => handleCompare(before, after)}
            onOpenLogs={(spanId) => open({ name: "logs", traceId: page.traceId, spanId })}
            onOpenTrace={(traceId, spanId) => handleOpenTrace(traceId, spanId)}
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
        <ErrorBoundary fallback={<PageError text="Failed to load metric" onBack={handleBack} />}>
          <SeriesPage
            metric={page.metric}
            onBack={handleBack}
            onOpenTrace={(traceId, spanId) => handleOpenTrace(traceId, spanId)}
          />
        </ErrorBoundary>
      );
    case "logs":
      return (
        <ErrorBoundary fallback={<PageError text="Failed to load logs" onBack={onBack} />}>
          <LogsPage
            traceId={page.traceId}
            spanId={page.spanId}
            onTraceChange={(traceId) =>
              dispatch({ type: "REPLACE_PAGE", payload: { name: "logs", traceId } })
            }
            onTraceClear={() => dispatch({ type: "REPLACE_PAGE", payload: { name: "logs" } })}
            onOpenTrace={(traceId, spanId) => handleOpenTrace(traceId, spanId)}
            onBack={onBack}
          />
        </ErrorBoundary>
      );
    default:
      return assertNever(page);
  }
}

interface PageOutletProps {
  navigation: NavigationState;
  dispatch: NavigationDispatch;
}

export function PageOutlet({ navigation, dispatch }: PageOutletProps) {
  const footer = use(FooterContext);

  const current = currentPage(navigation);

  return (
    <Content>
      <Suspense fallback={<PageLoading />}>
        {allPages(navigation).map(({ page, canGoBack }) => {
          const isCurrent = page.key === current.key;
          return (
            <Activity key={page.key} mode={isCurrent ? "visible" : "hidden"}>
              <FooterContext value={{ ...footer, shown: isCurrent }}>
                <ShownPage page={page} canGoBack={canGoBack} dispatch={dispatch} />
              </FooterContext>
            </Activity>
          );
        })}
      </Suspense>
    </Content>
  );
}
