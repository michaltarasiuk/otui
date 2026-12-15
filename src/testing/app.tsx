import { onTestFinished, spyOn } from "bun:test";

import type { DuckDBConnection } from "@duckdb/node-api";
import {
  focusManager,
  notifyManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";

import { App } from "#app/App.tsx";
import type { Tab } from "#app/router.tsx";
import { TABS } from "#app/TabBar.tsx";
import { QUERY_CLIENT_CONFIG, waitForInFlightQueries } from "#query/queryClient.ts";
import { ClipboardContext } from "#ui/keys/Clipboard.tsx";
import { isDefined } from "#utils/isDefined.ts";

import { silenceConsoleError } from "./console.ts";
import type { OtlpRequest } from "./fixtures/otlp.ts";
import { startTestReceiver } from "./receiver.ts";
import { mount, type TestScreen } from "./render.tsx";

export interface AppOptions {
  size?: { width: number; height: number };
  send?: OtlpRequest[];
  failOnce?: string;
}

export type TestApp = Awaited<ReturnType<typeof renderApp>>;

export async function renderApp({
  size = { width: 120, height: 30 },
  send = [],
  failOnce,
}: AppOptions = {}) {
  const resources = new AsyncDisposableStack();
  onTestFinished(() => resources.disposeAsync());

  const receiver = resources.use(await startTestReceiver());
  await receiver.send(...send);
  const connection = await receiver.connect();
  if (isDefined(failOnce)) {
    silenceConsoleError();
    resources.use(failFirstRun(connection, failOnce));
  }

  const queryClient = new QueryClient(QUERY_CLIENT_CONFIG);
  const copied: string[] = [];
  const { screen, unmount } = await mount(
    <QueryClientProvider client={queryClient}>
      <ClipboardContext
        value={(text) => {
          copied.push(text);
          return Promise.resolve(true);
        }}
      >
        <App
          connection={connection}
          httpUrl={receiver.httpUrl}
          grpcUrl={receiver.grpcUrl}
          onClear={() => receiver.clear()}
        />
      </ClipboardContext>
    </QueryClientProvider>,
    size,
  );
  resources.defer(() => focusManager.setFocused(undefined));
  resources.defer(unmount);
  resources.defer(() => settleQueries(queryClient));

  function waitForRows(texts: string[]) {
    return screen.waitFor(
      (frame) =>
        frame.tableRows.length === texts.length &&
        frame.tableRows.every((row, index) => row.includes(texts[index]!)),
      `rows containing ${texts.join(", ")}`,
    );
  }

  function waitForPage(tab: Tab) {
    const countRegex = new RegExp(` ${tab.slice(0, -1)}s?$`);
    return screen.waitFor((frame) => countRegex.test(frame.header), `the ${tab} page`);
  }

  async function openTab(tab: Tab) {
    await clickTab(screen, tab);
    return waitForPage(tab);
  }

  async function search(text: string) {
    screen.press("/");
    await screen.waitFor((frame) => frame.hints.includes("return apply"), "the search input");
    await screen.type(text);
  }

  function failRuns(sql: string) {
    silenceConsoleError();
    return failEveryRun(connection, sql);
  }

  async function settle() {
    await settleQueries(queryClient);
    return screen.captureFrame();
  }

  return {
    ...screen,
    receiver,
    copied,
    waitForRows,
    waitForPage,
    openTab,
    search,
    failRuns,
    settle,
  };
}

export async function renderPage(tab: Tab, options?: AppOptions) {
  const app = await renderApp(options);
  await app.openTab(tab);
  app.press("tab");
  await app.waitFor((frame) => frame.isOnList);
  return app;
}

export async function renderFailedPage(tab: Tab, options: AppOptions & { failOnce: string }) {
  const app = await renderApp(options);
  await clickTab(app, tab);
  await app.waitForText("Failed to load");
  app.press("tab");
  await app.waitFor((frame) => frame.hints.includes("r retry"), "the retry key");
  return app;
}

async function clickTab(screen: TestScreen, tab: Tab) {
  const { name } = TABS.find(({ value }) => value === tab)!;
  const { x, y } = (await screen.waitForText(name)).positionOf(name);
  await screen.mockMouse.click(x, y);
}

function failFirstRun(connection: DuckDBConnection, sql: string) {
  const runAndReadAll = connection.runAndReadAll.bind(connection);
  let failed = false;
  return spyOn(connection, "runAndReadAll").mockImplementation((...args) => {
    if (args[0] !== sql || failed) {
      return runAndReadAll(...args);
    }
    failed = true;
    return Promise.reject(new Error("The query failed"));
  });
}

function failEveryRun(connection: DuckDBConnection, sql: string) {
  const runAndReadAll = connection.runAndReadAll.bind(connection);
  return spyOn(connection, "runAndReadAll").mockImplementation((...args) =>
    args[0] === sql ? Promise.reject(new Error("The query failed")) : runAndReadAll(...args),
  );
}

async function settleQueries(queryClient: QueryClient) {
  while (queryClient.isFetching() > 0) {
    await waitForInFlightQueries(queryClient);
    await new Promise((resolve) => setImmediate(resolve));
  }
  await new Promise<void>((resolve) => notifyManager.schedule(() => resolve()));
}
