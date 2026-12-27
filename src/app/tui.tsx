import type { DuckDBConnection } from "@duckdb/node-api";
import {
  type CliRenderer,
  type CliRendererConfig,
  type ClipboardService,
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
import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";

import { QUERY_CLIENT_CONFIG, waitForQueries } from "#query/queryClient.ts";
import { TerminalSizeProvider } from "#ui/AvailableSizeContext.tsx";
import { ClipboardContext } from "#ui/keys/Clipboard.tsx";
import { FocusProvider } from "#ui/keys/Focus.tsx";

import { App } from "./App.tsx";

export const RENDERER_CONFIG = { autoFocus: false } satisfies CliRendererConfig;

function createKeymap(renderer: CliRenderer) {
  const keymap = createDefaultOpenTuiKeymap(renderer);
  registerDeadBindingWarnings(keymap);
  registerUnresolvedCommandWarnings(keymap);
  keymap.on("warning", ({ message }) => console.warn(message));
  keymap.on("error", ({ message }) => console.error(message));
  return keymap;
}

function createQueryClient() {
  return new QueryClient({
    ...QUERY_CLIENT_CONFIG,
    queryCache: new QueryCache({
      onError(error, query) {
        console.error(`Query ${JSON.stringify(query.queryKey)} failed`, error);
      },
    }),
  });
}

async function copyToClipboard(clipboard: ClipboardService, text: string) {
  const { host, terminal } = await clipboard.writeText(text, { destination: "best-available" });
  if (host.status === "failed") {
    console.error("Failed to copy to the host clipboard", host.error);
  }
  return host.status === "written" || terminal.status === "attempted";
}

interface TuiOptions {
  connection: DuckDBConnection;
  httpUrl: string;
  grpcUrl: string;
  mcpUrl?: string;
  onClear: () => Promise<void>;
}

export async function startTui({ connection, httpUrl, grpcUrl, mcpUrl, onClear }: TuiOptions) {
  const renderer = await createCliRenderer(RENDERER_CONFIG);
  const keymap = createKeymap(renderer);
  const queryClient = createQueryClient();
  const clipboard = createClipboard({
    host: createHostClipboard(),
    terminal: createRendererClipboardAdapter(renderer),
  });

  createRoot(renderer).render(
    <StrictMode>
      <KeymapProvider keymap={keymap}>
        <FocusProvider>
          <TerminalSizeProvider>
            <QueryClientProvider client={queryClient}>
              <ClipboardContext value={(text) => copyToClipboard(clipboard, text)}>
                <App
                  connection={connection}
                  httpUrl={httpUrl}
                  grpcUrl={grpcUrl}
                  mcpUrl={mcpUrl}
                  onClear={onClear}
                />
              </ClipboardContext>
            </QueryClientProvider>
          </TerminalSizeProvider>
        </FocusProvider>
      </KeymapProvider>
    </StrictMode>,
  );

  return {
    closed: renderer.closed
      .then(() => clipboard.dispose())
      .then(() => waitForQueries(queryClient))
      .then(() => queryClient.clear()),
  };
}
