import type { DuckDBConnection } from "@duckdb/node-api";

import { TraceMarkProvider } from "#traces/trace-mark.tsx";
import { PauseProvider } from "#ui/keys/pause.tsx";

import { KeymapProvider } from "./keymap-provider.tsx";
import { NavigationProvider } from "./navigation.tsx";
import { ReceiverProvider } from "./receiver-provider.tsx";
import { Shell } from "./shell.tsx";

interface AppProps {
  connection: DuckDBConnection;
  httpUrl: string;
  grpcUrl: string;
  mcpUrl?: string;
  onClear: () => Promise<void>;
}

export function App({ connection, httpUrl, grpcUrl, mcpUrl, onClear }: AppProps) {
  return (
    <ReceiverProvider
      connection={connection}
      httpUrl={httpUrl}
      grpcUrl={grpcUrl}
      mcpUrl={mcpUrl}
      onClear={onClear}
    >
      <PauseProvider>
        <KeymapProvider>
          <NavigationProvider>
            <TraceMarkProvider>
              <Shell />
            </TraceMarkProvider>
          </NavigationProvider>
        </KeymapProvider>
      </PauseProvider>
    </ReceiverProvider>
  );
}
