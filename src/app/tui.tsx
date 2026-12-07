import type { DuckDBConnection } from "@duckdb/node-api";
import {
  type CliRendererConfig,
  createClipboard,
  createCliRenderer,
  createHostClipboard,
  createRendererClipboardAdapter,
} from "@opentui/core";
import {
  registerDeadBindingWarnings,
  registerUnresolvedCommandWarnings,
} from "@opentui/keymap/addons";
import { createDefaultOpenTuiKeymap } from "@opentui/keymap/opentui";
import { KeymapProvider } from "@opentui/keymap/react";
import { createRoot } from "@opentui/react";
import { QueryCache, QueryClient } from "@tanstack/react-query";
import { StrictMode } from "react";

import {
  QUERY_CLIENT_CONFIG,
  QueryProvider,
  waitForInFlightQueries,
} from "#query/query-client.tsx";
import { TerminalSizeProvider } from "#ui/available-size.tsx";
import { ClipboardContext } from "#ui/keys/clipboard.tsx";
import { isDefined } from "#utils/is-defined.ts";

import { App } from "./app.tsx";

const FOCUS_CONTROLLED_BY_APP = true;

export const RENDERER_CONFIG = { autoFocus: !FOCUS_CONTROLLED_BY_APP } satisfies CliRendererConfig;

interface TuiOptions {
  connection: DuckDBConnection;
  httpUrl: string;
  grpcUrl: string;
  mcpUrl?: string;
  onClear: () => Promise<void>;
}

export async function startTui({ connection, httpUrl, grpcUrl, mcpUrl, onClear }: TuiOptions) {
  const renderer = await createCliRenderer(RENDERER_CONFIG);

  const keymap = createDefaultOpenTuiKeymap(renderer);
  registerDeadBindingWarnings(keymap);
  registerUnresolvedCommandWarnings(keymap);
  keymap.on("warning", ({ message }) => console.warn(message));
  keymap.on("error", ({ message }) => console.error(message));

  const queryClient = new QueryClient({
    ...QUERY_CLIENT_CONFIG,
    queryCache: new QueryCache({
      onError: (error, query) =>
        console.error(`Query ${JSON.stringify(query.queryKey)} failed`, error),
    }),
  });

  renderer.keyInput.on("keypress", (key) => {
    if (key.name === "`" && !isDefined(renderer.currentFocusedEditor)) {
      renderer.console.toggle();
    }
  });

  const clipboard = createClipboard({
    host: createHostClipboard(),
    terminal: createRendererClipboardAdapter(renderer),
  });

  async function copy(text: string) {
    const { host, terminal } = await clipboard.writeText(text, { destination: "best-available" });
    if (host.status === "failed") {
      console.error("Copying to the host clipboard failed", host.error);
    }
    return host.status === "written" || terminal.status === "attempted";
  }

  createRoot(renderer).render(
    <StrictMode>
      <KeymapProvider keymap={keymap}>
        <TerminalSizeProvider>
          <QueryProvider queryClient={queryClient} connection={connection}>
            <ClipboardContext value={(text) => copy(text)}>
              <App httpUrl={httpUrl} grpcUrl={grpcUrl} mcpUrl={mcpUrl} onClear={onClear} />
            </ClipboardContext>
          </QueryProvider>
        </TerminalSizeProvider>
      </KeymapProvider>
    </StrictMode>,
  );

  return {
    closed: renderer.closed
      .then(() => clipboard.dispose())
      .then(() => waitForInFlightQueries(queryClient))
      .then(() => queryClient.clear()),
  };
}
