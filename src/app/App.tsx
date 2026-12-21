import type { DuckDBConnection } from "@duckdb/node-api";

import { ConnectionContext } from "#query/ConnectionContext.ts";
import { TraceMarkProvider } from "#traces/TraceMarkContext.tsx";

import { ReceiverStatus } from "./ReceiverStatus.tsx";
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
    <ConnectionContext value={connection}>
      <TraceMarkProvider>
        <Shell
          status={<ReceiverStatus httpUrl={httpUrl} grpcUrl={grpcUrl} mcpUrl={mcpUrl} />}
          onClear={onClear}
        />
      </TraceMarkProvider>
    </ConnectionContext>
  );
}
