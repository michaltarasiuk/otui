import type { DuckDBConnection } from "@duckdb/node-api";

import { TraceMarkProvider } from "#traces/TraceMarkContext.tsx";
import { PauseProvider } from "#ui/keys/PauseContext.tsx";

import { ReceiverProvider } from "./ReceiverContext.tsx";
import { Shell } from "./Shell.tsx";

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
        <TraceMarkProvider>
          <Shell />
        </TraceMarkProvider>
      </PauseProvider>
    </ReceiverProvider>
  );
}
