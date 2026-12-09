import { useKeymap } from "@opentui/keymap/react";
import { useQueryClient } from "@tanstack/react-query";
import { Activity, Suspense, useState } from "react";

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
import { type Page, useNavigation } from "./use-navigation.ts";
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
  const { tab, pages, canGoBack, back, navigate, replace, selectTab, reset } = useNavigation();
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

  function openTrace(traceId: string, spanId: string | null) {
    navigate({ name: "trace", traceId, spanId });
  }

  function compare(before: string, after: string) {
    navigate({ name: "compare", before, after });
  }

  const optionalBack = canGoBack ? back : undefined;

  function renderPage(page: Page) {
    switch (page.name) {
      case "traces":
        return (
          <ErrorBoundary
            fallback={<PageError text="Failed to load traces" onBack={optionalBack} />}
          >
            <TracesPage
              marked={marked}
              onOpen={(traceId, spanId) => openTrace(traceId, spanId)}
              onMark={(marked) => setMarked(marked)}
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
              marked={marked}
              onBack={back}
              onMark={(marked) => setMarked(marked)}
              onCompare={(before, after) => compare(before, after)}
              onOpenLogs={(spanId) => navigate({ name: "logs", traceId: page.traceId, spanId })}
              onOpenTrace={(traceId, spanId) => openTrace(traceId, spanId)}
            />
          </ErrorBoundary>
        );
      case "metrics":
        return (
          <ErrorBoundary fallback={<PageError text="Failed to load metrics" />}>
            <MetricsPage onOpen={(metric) => navigate({ name: "series", metric })} />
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
                {pages.map((page, index) => (
                  <Activity key={page.key} mode={index === pages.length - 1 ? "visible" : "hidden"}>
                    {renderPage(page)}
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
