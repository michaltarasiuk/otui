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

import { QUERY_CLIENT_CONFIG, waitForInFlightQueries } from "#query/queryClient.ts";
import { TerminalSizeContextController } from "#ui/AvailableSizeContext.tsx";
import { ClipboardContext } from "#ui/keys/Clipboard.tsx";

import { App } from "./App.tsx";

const FOCUS_CONTROLLED_BY_APP = true;

export const RENDERER_CONFIG = { autoFocus: !FOCUS_CONTROLLED_BY_APP } satisfies CliRendererConfig;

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
      onError: (error, query) =>
        console.error(`Query ${JSON.stringify(query.queryKey)} failed`, error),
    }),
  });
}

async function copyToClipboard(clipboard: ClipboardService, text: string) {
  const { host, terminal } = await clipboard.writeText(text, { destination: "best-available" });
  if (host.status === "failed") {
    console.error("Copying to the host clipboard failed", host.error);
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
        <TerminalSizeContextController>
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
        </TerminalSizeContextController>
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
