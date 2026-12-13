import type { DuckDBConnection } from "@duckdb/node-api";
import { createContext, use } from "react";

import { ConnectionContext } from "#query/ConnectionContext.ts";
import { isDefined } from "#utils/isDefined.ts";

interface Receiver {
  httpUrl: string;
  grpcUrl: string;
  mcpUrl?: string;
  clear: () => Promise<void>;
}

const ReceiverContext = createContext<Receiver | undefined>(undefined);

export function useReceiver() {
  const receiver = use(ReceiverContext);
  if (!isDefined(receiver)) {
    throw new Error("useReceiver must be used within a ReceiverProvider");
  }
  return receiver;
}

interface ReceiverProviderProps {
  connection: DuckDBConnection;
  httpUrl: string;
  grpcUrl: string;
  mcpUrl?: string;
  onClear: () => Promise<void>;
  children: React.ReactNode;
}

export function ReceiverProvider({
  connection,
  httpUrl,
  grpcUrl,
  mcpUrl,
  onClear,
  children,
}: ReceiverProviderProps) {
  return (
    <ConnectionContext value={connection}>
      <ReceiverContext value={{ httpUrl, grpcUrl, mcpUrl, clear: onClear }}>
        {children}
      </ReceiverContext>
    </ConnectionContext>
  );
}
