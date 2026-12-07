import type { DuckDBConnection } from "@duckdb/node-api";
import {
  environmentManager,
  focusManager,
  type QueryClient,
  type QueryClientConfig,
  QueryClientProvider,
} from "@tanstack/react-query";

import { isDefined } from "#utils/is-defined.ts";
import { SECOND_MS } from "#utils/time.ts";

import { ConnectionContext } from "./connection.ts";

const POLL_INTERVAL_MS = SECOND_MS;

export const QUERY_CLIENT_CONFIG = {
  defaultOptions: {
    queries: {
      networkMode: "always",
      retry: false,
      refetchInterval: POLL_INTERVAL_MS,
      staleTime: () => (focusManager.isFocused() ? POLL_INTERVAL_MS : "static"),
    },
  },
} satisfies QueryClientConfig;

function enableRefetchWithoutWindow() {
  environmentManager.setIsServer(() => false);
}

enableRefetchWithoutWindow();

export async function waitForInFlightQueries(queryClient: QueryClient) {
  const promises = queryClient
    .getQueryCache()
    .findAll({ fetchStatus: "fetching" })
    .map((query) => query.promise)
    .filter((promise) => isDefined(promise));
  await Promise.allSettled(promises);
}

interface QueryProviderProps {
  queryClient: QueryClient;
  connection: DuckDBConnection;
  children: React.ReactNode;
}

export function QueryProvider({ queryClient, connection, children }: QueryProviderProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <ConnectionContext value={connection}>{children}</ConnectionContext>
    </QueryClientProvider>
  );
}
