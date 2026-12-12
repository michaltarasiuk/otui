import type { DuckDBConnection } from "@duckdb/node-api";

import { TraceMarkContextController } from "#traces/TraceMarkContext.tsx";
import { PauseContextController } from "#ui/keys/PauseContext.tsx";

import { AppKeymapContextController } from "./AppKeymapContext.tsx";
import { ReceiverContextController } from "./ReceiverContext.tsx";
import { Shell } from "./Shell.tsx";

interface Props {
  connection: DuckDBConnection;
  httpUrl: string;
  grpcUrl: string;
  mcpUrl?: string;
  onClear: () => Promise<void>;
}

export function App({ connection, httpUrl, grpcUrl, mcpUrl, onClear }: Props) {
  return (
    <ReceiverContextController
      connection={connection}
      httpUrl={httpUrl}
      grpcUrl={grpcUrl}
      mcpUrl={mcpUrl}
      onClear={onClear}
    >
      <PauseContextController>
        <AppKeymapContextController>
          <TraceMarkContextController>
            <Shell />
          </TraceMarkContextController>
        </AppKeymapContextController>
      </PauseContextController>
    </ReceiverContextController>
  );
}
