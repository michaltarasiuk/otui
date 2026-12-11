import { Activity, Suspense, use } from "react";

import { FIRST_LOGS_STATE, LogsPage } from "#logs/logs-page.tsx";
import { MetricsPage } from "#metrics/list/metrics-page.tsx";
import { FIRST_SERIES_STATE, SeriesPage } from "#metrics/series/series-page.tsx";
import { FIRST_COMPARE_STATE, TraceComparePage } from "#traces/compare/trace-compare-page.tsx";
import { TracesPage } from "#traces/list/traces-page.tsx";
import { FIRST_WATERFALL_STATE, WaterfallPage } from "#traces/waterfall/waterfall-page.tsx";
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
  const { canGoBack, open, back, updatePage } = useNavigation();

  const optionalBack = canGoBack ? back : undefined;

  function openTrace(traceId: string, spanId: string | null) {
    open({ name: "trace", traceId, spanId, state: FIRST_WATERFALL_STATE });
  }

  function compare(before: string, after: string) {
    open({ name: "compare", before, after, state: FIRST_COMPARE_STATE });
  }

  switch (page.name) {
    case "traces":
      return (
        <ErrorBoundary fallback={<PageError text="Failed to load traces" onBack={optionalBack} />}>
          <TracesPage
            state={page.state}
            onStateChange={(update) =>
              updatePage(page.key, (page) =>
                page.name === "traces" ? { ...page, state: update(page.state) } : page,
              )
            }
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
            state={page.state}
            onStateChange={(update) =>
              updatePage(page.key, (page) =>
                page.name === "compare" ? { ...page, state: update(page.state) } : page,
              )
            }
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
            state={page.state}
            onStateChange={(update) =>
              updatePage(page.key, (page) =>
                page.name === "trace" ? { ...page, state: update(page.state) } : page,
              )
            }
            onBack={back}
            onCompare={(before, after) => compare(before, after)}
            onOpenLogs={(spanId) =>
              open({ name: "logs", state: { ...FIRST_LOGS_STATE, traceId: page.traceId, spanId } })
            }
            onOpenTrace={(traceId, spanId) => openTrace(traceId, spanId)}
          />
        </ErrorBoundary>
      );
    case "metrics":
      return (
        <ErrorBoundary fallback={<PageError text="Failed to load metrics" />}>
          <MetricsPage
            state={page.state}
            onStateChange={(update) =>
              updatePage(page.key, (page) =>
                page.name === "metrics" ? { ...page, state: update(page.state) } : page,
              )
            }
            onOpen={(metric) => open({ name: "series", metric, state: FIRST_SERIES_STATE })}
          />
        </ErrorBoundary>
      );
    case "series":
      return (
        <ErrorBoundary fallback={<PageError text="Failed to load metric" onBack={back} />}>
          <SeriesPage
            metric={page.metric}
            state={page.state}
            onStateChange={(update) =>
              updatePage(page.key, (page) =>
                page.name === "series" ? { ...page, state: update(page.state) } : page,
              )
            }
            onBack={back}
            onOpenTrace={(traceId, spanId) => openTrace(traceId, spanId)}
          />
        </ErrorBoundary>
      );
    case "logs":
      return (
        <ErrorBoundary fallback={<PageError text="Failed to load logs" onBack={optionalBack} />}>
          <LogsPage
            state={page.state}
            onStateChange={(update) =>
              updatePage(page.key, (page) =>
                page.name === "logs" ? { ...page, state: update(page.state) } : page,
              )
            }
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
  const { shown, currentPage, livePage } = useNavigation();
  const footer = use(FooterContext);

  return (
    <Content>
      <Suspense fallback={<PageLoading />}>
        {allPages(shown).map((page) => {
          const isCurrent = page.key === currentPage.key;
          return (
            <Activity key={page.key} mode={isCurrent ? "visible" : "hidden"}>
              <FooterContext value={{ ...footer, shown: isCurrent }}>
                <ShownPage page={livePage(page)} />
              </FooterContext>
            </Activity>
          );
        })}
      </Suspense>
    </Content>
  );
}
