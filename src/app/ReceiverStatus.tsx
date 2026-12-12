import type { DuckDBConnection } from "@duckdb/node-api";
import { queryOptions, useQuery } from "@tanstack/react-query";

import { useConnection } from "#query/ConnectionContext.ts";
import { type ReceiverCounters, readReceiverCounters } from "#receiver/receiverCounters.ts";
import { useAvailableSize } from "#ui/AvailableSizeContext.tsx";
import { COLUMN_GAP } from "#ui/columns.ts";
import { usePause } from "#ui/keys/PauseContext.tsx";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { formatCount } from "#utils/number.ts";
import { formatAgo } from "#utils/time.ts";

import { useReceiver } from "./ReceiverContext.tsx";
import { TABS_WIDTH } from "./TabBar.tsx";
import { HEADER_PADDING_RIGHT } from "./Window.tsx";

const SEPARATOR = " · ";
const PAUSED = `paused${SEPARATOR}`;

function receiverCountersQuery(connection: DuckDBConnection, listenUrl: string) {
  return queryOptions({
    queryKey: ["receiver-counters", listenUrl],
    queryFn: () => readReceiverCounters(connection, listenUrl),
  });
}

function formatReceived({ total_rows, last_received_age_ms }: ReceiverCounters) {
  if (total_rows === 0) {
    return "nothing received yet";
  }
  const received = `${formatCount(total_rows, "item")} received`;
  return isDefined(last_received_age_ms)
    ? `${received} ${formatAgo(last_received_age_ms)}`
    : received;
}

function formatEndpoint(protocol: string, url: string) {
  return `${protocol} ${new URL(url).host}`;
}

function fitDetails(details: string[], width: number) {
  let fitted = details;
  while (fitted.length > 1 && fitted.join(SEPARATOR).length > width) {
    fitted = fitted.slice(0, -1);
  }
  return fitted;
}

export function ReceiverStatus() {
  const { httpUrl, grpcUrl, mcpUrl } = useReceiver();
  const { isPaused } = usePause();
  const { width } = useAvailableSize();
  const connection = useConnection();
  const { data: counters } = useQuery(receiverCountersQuery(connection, httpUrl));

  const details = [
    isDefined(counters) ? formatReceived(counters) : undefined,
    formatEndpoint("OTLP/HTTP", httpUrl),
    formatEndpoint("OTLP/gRPC", grpcUrl),
    isDefined(mcpUrl) ? formatEndpoint("MCP", mcpUrl) : undefined,
  ].filter((detail) => isDefined(detail));
  const statusWidth =
    width - TABS_WIDTH - COLUMN_GAP - HEADER_PADDING_RIGHT - (isPaused ? PAUSED.length : 0);

  return (
    <text fg={THEME.textMuted} wrapMode="none" truncate>
      {isPaused && <span fg={THEME.textWarning}>{PAUSED}</span>}
      {fitDetails(details, statusWidth).join(SEPARATOR)}
    </text>
  );
}
