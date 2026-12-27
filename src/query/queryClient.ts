import {
  environmentManager,
  focusManager,
  type QueryClient,
  type QueryClientConfig,
} from "@tanstack/react-query";

import { isDefined } from "#utils/isDefined.ts";
import { SECOND_MS } from "#utils/time.ts";

const POLL_INTERVAL_MS = SECOND_MS;

export const QUERY_CLIENT_CONFIG = {
  defaultOptions: {
    queries: {
      networkMode: "always",
      retry: false,
      refetchInterval: POLL_INTERVAL_MS,
      staleTime() {
        return focusManager.isFocused() ? POLL_INTERVAL_MS : Infinity;
      },
    },
  },
} satisfies QueryClientConfig;

function enableRefetchWithoutWindow() {
  environmentManager.setIsServer(() => false);
}

enableRefetchWithoutWindow();

export async function waitForQueries(queryClient: QueryClient) {
  const promises = queryClient
    .getQueryCache()
    .findAll({ fetchStatus: "fetching" })
    .map((query) => query.promise)
    .filter((promise) => isDefined(promise));
  await Promise.allSettled(promises);
}
