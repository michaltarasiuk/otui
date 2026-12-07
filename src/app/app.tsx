import { useKeymap } from "@opentui/keymap/react";
import { useQueryClient } from "@tanstack/react-query";
import { Activity, Fragment, Suspense, useState } from "react";

import { LogsPage } from "#logs/logs-page.tsx";
import { MetricsPage } from "#metrics/list/metrics-page.tsx";
import { SeriesPage } from "#metrics/series/series-page.tsx";
import { TraceComparePage } from "#traces/compare/trace-compare-page.tsx";
import { TracesPage } from "#traces/list/traces-page.tsx";
import type { MarkedTrace } from "#traces/trace.ts";
import { WaterfallPage } from "#traces/waterfall/waterfall-page.tsx";
import { ErrorBoundary } from "#ui/error-boundary.tsx";
import { KeysScope } from "#ui/keys/focus.tsx";
import { AppKeysContext, Key } from "#ui/keys/key-hints.tsx";
import { PauseKey } from "#ui/keys/pause.tsx";
import { Region, RegionKeys, useRegions } from "#ui/keys/region.tsx";
import { assertNever } from "#utils/assert-never.ts";
import { isDefined } from "#utils/is-defined.ts";

import { activeHelp, Help, type HelpEntry } from "./help.tsx";
import { PageError, PageLoading } from "./page-fallback.tsx";
import { ReceiverStatus } from "./receiver-status.tsx";
import { TabKeys, Tabs } from "./tabs.tsx";
import { useEditing } from "./use-editing.ts";
import { type To, useRouter } from "./use-router.ts";
import { Content, TopBar, Window } from "./window.tsx";

interface AppProps {
  httpUrl: string;
  grpcUrl: string;
  mcpUrl?: string;
  onClear: () => Promise<void>;
}

export function App({ httpUrl, grpcUrl, mcpUrl, onClear }: AppProps) {
  const queryClient = useQueryClient();
  const keymap = useKeymap();
  const editing = useEditing();
  const { tab, pages, canGoBack, back, navigate, replace, selectTab, reset } = useRouter();
  const regions = useRegions(["tabs", "content"]);
  const [clears, setClears] = useState(0);
  const [help, setHelp] = useState<HelpEntry[]>();
  const [marked, setMarked] = useState<MarkedTrace>();

  async function clear() {
    try {
      await onClear();
    } catch (error) {
      console.error("Clearing telemetry failed", error);
      return;
    }
    reset();
    setMarked(undefined);
    setClears((clears) => clears + 1);
    await queryClient.resetQueries();
  }

  function renderPage(to: To) {
    switch (to.page) {
      case "traces":
        return (
          <ErrorBoundary
            fallback={
              <PageError text="Failed to load traces" onBack={canGoBack ? back : undefined} />
            }
          >
            <TracesPage
              marked={marked}
              onOpen={(traceId, spanId) => navigate({ page: "trace", traceId, spanId })}
              onMark={(marked) => setMarked(marked)}
              onCompare={(before, after) => navigate({ page: "compare", before, after })}
              onBack={canGoBack ? back : undefined}
            />
          </ErrorBoundary>
        );
      case "compare":
        return (
          <ErrorBoundary fallback={<PageError text="Failed to load traces" onBack={back} />}>
            <Fragment key={to.before}>
              <TraceComparePage
                key={to.after}
                before={to.before}
                after={to.after}
                onBack={back}
                onOpenTrace={(traceId, spanId) => navigate({ page: "trace", traceId, spanId })}
              />
            </Fragment>
          </ErrorBoundary>
        );
      case "trace":
        return (
          <ErrorBoundary fallback={<PageError text="Failed to load trace" onBack={back} />}>
            <Fragment key={to.traceId}>
              <WaterfallPage
                key={to.spanId}
                traceId={to.traceId}
                spanId={to.spanId}
                marked={marked}
                onBack={back}
                onMark={(marked) => setMarked(marked)}
                onCompare={(before, after) => navigate({ page: "compare", before, after })}
                onOpenLogs={(spanId) => navigate({ page: "logs", traceId: to.traceId, spanId })}
                onOpenTrace={(traceId, spanId) => navigate({ page: "trace", traceId, spanId })}
              />
            </Fragment>
          </ErrorBoundary>
        );
      case "metrics":
        return (
          <ErrorBoundary fallback={<PageError text="Failed to load metrics" />}>
            <MetricsPage onOpen={(metric) => navigate({ page: "series", metric })} />
          </ErrorBoundary>
        );
      case "series":
        return (
          <ErrorBoundary fallback={<PageError text="Failed to load metric" onBack={back} />}>
            <SeriesPage
              key={to.metric.metric_id}
              metric={to.metric}
              onBack={back}
              onOpenTrace={(traceId, spanId) => navigate({ page: "trace", traceId, spanId })}
            />
          </ErrorBoundary>
        );
      case "logs":
        return (
          <ErrorBoundary
            fallback={
              <PageError text="Failed to load logs" onBack={canGoBack ? back : undefined} />
            }
          >
            <LogsPage
              traceId={to.traceId}
              spanId={to.spanId}
              onTraceChange={(traceId) => replace({ page: "logs", traceId })}
              onOpenTrace={(traceId, spanId) => navigate({ page: "trace", traceId, spanId })}
              onBack={canGoBack ? back : undefined}
            />
          </ErrorBoundary>
        );
      default:
        return assertNever(to);
    }
  }

  const keys = (
    <>
      {!editing && (
        <>
          <Region regions={regions} name="tabs">
            <TabKeys current={tab} onSelect={(tab) => selectTab(tab)} />
          </Region>
          <PauseKey />
          <RegionKeys regions={regions}>next region</RegionKeys>
          <Key name="?" onPress={() => setHelp(activeHelp(keymap))}>
            help
          </Key>
        </>
      )}
      <Key name="ctrl+l" description="clear telemetry" onPress={() => clear()} />
    </>
  );

  return (
    <AppKeysContext value={keys}>
      <Window>
        <KeysScope enabled={!isDefined(help)}>
          <TopBar>
            <Region regions={regions} name="tabs">
              <Tabs current={tab} onSelect={(tab) => selectTab(tab)} />
            </Region>
            <ReceiverStatus httpUrl={httpUrl} grpcUrl={grpcUrl} mcpUrl={mcpUrl} />
          </TopBar>
          <Region key={clears} regions={regions} name="content">
            <Content>
              <Suspense fallback={<PageLoading />}>
                {pages.map(({ key, to, visible }) => (
                  <Activity key={key} mode={visible ? "visible" : "hidden"}>
                    {renderPage(to)}
                  </Activity>
                ))}
              </Suspense>
            </Content>
          </Region>
        </KeysScope>
        {isDefined(help) && <Help entries={help} onClose={() => setHelp(undefined)} />}
      </Window>
    </AppKeysContext>
  );
}
